#!/bin/bash

set -e

echo "🔐 Initializing HashiCorp Vault..."

# Wait for Vault to be ready
echo "⏳ Waiting for Vault to be ready..."
until vault status -address=http://localhost:8200; do
    echo "Vault is not ready yet. Waiting..."
    sleep 2
done

# Check if Vault is already initialized
if vault status -address=http://localhost:8200 | grep -q "Initialized.*true"; then
    echo "✅ Vault is already initialized"
    exit 0
fi

# Initialize Vault
echo "🔧 Initializing Vault..."
INIT_OUTPUT=$(vault operator init -address=http://localhost:8200 -key-shares=5 -key-threshold=3)

# Save unseal keys and root token
echo "$INIT_OUTPUT" > /tmp/vault-init.txt
chmod 600 /tmp/vault-init.txt

# Extract unseal keys and root token
UNSEAL_KEYS=$(echo "$INIT_OUTPUT" | grep "Unseal Key" | awk '{print $NF}')
ROOT_TOKEN=$(echo "$INIT_OUTPUT" | grep "Initial Root Token" | awk '{print $NF}')

# Save to files for later use
echo "$UNSEAL_KEYS" > /tmp/unseal_keys.txt
echo "$ROOT_TOKEN" > /tmp/root_token.txt
chmod 600 /tmp/unseal_keys.txt /tmp/root_token.txt

echo "🔑 Unseal keys saved to /tmp/unseal_keys.txt"
echo "🎫 Root token saved to /tmp/root_token.txt"

# Unseal Vault
echo "🔓 Unsealing Vault..."
echo "$UNSEAL_KEYS" | head -3 | while read key; do
    vault operator unseal -address=http://localhost:8200 "$key"
done

# Login with root token
echo "🔑 Logging in with root token..."
vault login -address=http://localhost:8200 "$ROOT_TOKEN"

echo "✅ Vault initialization complete!"
echo "📋 Next steps:"
echo "   1. Run: npm run vault:setup"
echo "   2. Save the unseal keys and root token securely"
