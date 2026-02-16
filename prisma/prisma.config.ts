export default {
  datasources: {
    db: {
      url: process.env.DATABASE_URL || 'postgresql://postgres:postgres_password@localhost:5434/vault_demo',
    },
  },
};
