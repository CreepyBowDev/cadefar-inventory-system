'use strict';

// CU56 · Buscar medicamento escaneando el código de barras
// Agrega el código de barras del fabricante (EAN/UPC) al catálogo. Es opcional
// y único: los medicamentos existentes quedan con NULL, sin perder datos.
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE \`medicamento\`
        ADD COLUMN \`codigo_barras\` VARCHAR(32) NULL AFTER \`codigo_medicamento\`,
        ADD UNIQUE INDEX \`uq_medicamento_codigo_barras\` (\`codigo_barras\`);
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE \`medicamento\`
        DROP INDEX \`uq_medicamento_codigo_barras\`,
        DROP COLUMN \`codigo_barras\`;
    `);
  }
};
