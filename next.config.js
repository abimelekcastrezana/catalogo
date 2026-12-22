/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['sequelize', 'pg', 'pg-hstore'],
  // La página de la consultoría vivió primero en /soluciones (dic 2026); los enlaces viejos siguen sirviendo.
  async redirects() {
    return [{ source: '/soluciones', destination: '/software-a-medida', permanent: true }];
  },
};

module.exports = nextConfig;
