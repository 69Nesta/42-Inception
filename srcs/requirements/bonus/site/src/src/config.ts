// Change these to match your own setup.
export const LOGIN = 'rpetit'

// Services shown on the docker network (VM level). Put your own bonuses here.
export const SERVICES = [
  { name: 'nginx', port: ':443' },
  { name: 'wordpress', port: ':9000' },
  { name: 'mariadb', port: ':3306' },
  { name: 'redis', port: ':6379' },
  { name: 'ftp', port: ':21' },
  { name: 'adminer', port: 'php' },
]
