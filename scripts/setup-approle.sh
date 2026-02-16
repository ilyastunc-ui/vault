#!/bin/bash

set -e

echo "🔧 Setting up Vault AppRole and PostgreSQL database secrets engine..."

# Check if Vault is unsealed and accessible
if ! docker exec vault-server vault status | grep -q "Initialized.*true"; then
    echo "❌ Vault is not initialized. Please run: npm run vault:init"
    exit 1
fi

# Check if Vault is sealed
if docker exec vault-server vault status | grep -q "Sealed.*true"; then
    echo "❌ Vault is sealed. Please unseal it first."
    exit 1
fi

# Login with root token (assuming it's in /tmp/root_token.txt)
if [ -f /tmp/root_token.txt ]; then
    ROOT_TOKEN=$(cat /tmp/root_token.txt)
    docker exec vault-server vault login "$ROOT_TOKEN"
else
    echo "❌ Root token not found. Please ensure Vault was initialized properly."
    exit 1
fi

# Enable AppRole auth method
echo "🔐 Enabling AppRole auth method..."
docker exec vault-server vault auth enable approle

# Enable database secrets engine
echo "🗄️ Enabling database secrets engine..."
docker exec vault-server vault secrets enable database

# Configure PostgreSQL database connection
echo "🔗 Configuring PostgreSQL database connection..."
docker exec vault-server vault write database/config/postgres \
    plugin_name="postgresql-database-plugin" \
    allowed_roles="dynamic-db-role" \
    connection_url="postgresql://{{username}}:{{password}}@postgres:5432/vault_demo" \
    username="postgres" \
    password="postgres_password"

# Create dynamic database role with 1 minute TTL
echo "👥 Creating dynamic database role..."
docker exec vault-server vault write database/roles/dynamic-db-role \
    db_name="postgres" \
    creation_statements="CREATE ROLE \"{{name}}\" WITH LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}'; GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO \"{{name}}\"; GRANT USAGE ON SCHEMA public TO \"{{name}}\"; GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO \"{{name}}\";" \
    default_ttl="1m" \
    max_ttl="2m"

# Create policy for database credentials
echo "📋 Creating database policy..."
cat > /tmp/db-policy.hcl << EOF
path "database/creds/dynamic-db-role" {
  capabilities = ["read"]
}
EOF

docker exec vault-server vault policy write db-policy /tmp/db-policy.hcl

# Create AppRole with the policy
echo "🔐 Creating AppRole..."
docker exec vault-server vault write auth/approle/role/nestjs-app \
    policies="db-policy" \
    token_ttl="1h" \
    token_max_ttl="24h" \
    token_policies="db-policy"

# Get Role ID and Secret ID
echo "🔑 Getting AppRole credentials..."
ROLE_ID=$(docker exec vault-server vault read -field=role_id auth/approle/role/nestjs-app/role-id)
SECRET_ID=$(docker exec vault-server vault write -field=secret_id -f auth/approle/role/nestjs-app/secret-id)

# Save credentials to .env file
echo "💾 Saving credentials to .env file..."
cat > .env << EOF
VAULT_ADDR=http://localhost:8200
VAULT_ROLE_ID=$ROLE_ID
VAULT_SECRET_ID=$SECRET_ID
EOF

echo "✅ AppRole setup complete!"
echo "📋 Environment variables saved to .env file"
echo "🔐 Role ID: $ROLE_ID"
echo "🔑 Secret ID: $SECRET_ID"
echo ""
echo "📋 Next steps:"
echo "   1. Copy .env file to your application"
echo "   2. Start the NestJS application"
echo "   3. Test the database connection"
