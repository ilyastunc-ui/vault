-- Create the main database if it doesn't exist
-- This is handled by POSTGRES_DB environment variable

-- Grant necessary permissions to the postgres user for dynamic role creation
-- This allows Vault to create new users with proper permissions
GRANT CREATE ON DATABASE vault_demo TO postgres;

-- Connect to the vault_demo database
\c vault_demo;

-- Create a simple users table for demonstration
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Grant permissions on the users table to the postgres user
-- This will be inherited by dynamically created users
GRANT ALL PRIVILEGES ON TABLE users TO postgres;
GRANT ALL PRIVILEGES ON SEQUENCE users_id_seq TO postgres;

-- Insert some sample data
INSERT INTO users (name, email) VALUES 
    ('John Doe', 'john.doe@example.com'),
    ('Jane Smith', 'jane.smith@example.com')
ON CONFLICT (email) DO NOTHING;
