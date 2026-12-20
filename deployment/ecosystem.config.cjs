module.exports = {
  apps: [
    {
      name: 'rudra-gym-api',
      cwd: '/var/www/rudra-gym/backend',
      script: 'dist/server.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 4000,
      },
    },
  ],
};
