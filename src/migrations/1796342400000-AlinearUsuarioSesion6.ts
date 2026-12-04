import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Renombra columnas y el valor enum existente sin recrear usuarios ni perder hashes. */
export class AlinearUsuarioSesion61796342400000 implements MigrationInterface {
  private async renombrar(q: QueryRunner, revertir: boolean) {
    const options = q.connection.options as { schema?: string };
    const schema = options.schema ?? 'public';
    const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"';
    const tabla = `${quote(schema)}."usuarios"`;
    if (!(await q.hasTable(`${schema}.usuarios`))) return;
    const origen = revertir ? 'rol' : 'role';
    const destino = revertir ? 'role' : 'rol';
    if (await q.hasColumn(`${schema}.usuarios`, origen)) {
      if (await q.hasColumn(`${schema}.usuarios`, destino)) {
        throw new Error(
          'Existen role y rol: revisa las columnas antes de continuar',
        );
      }
      const tipos = (await q.query(
        `SELECT t.typname, n.nspname FROM pg_attribute a
         JOIN pg_type t ON t.oid = a.atttypid JOIN pg_namespace n ON n.oid = t.typnamespace
         WHERE a.attrelid = $1::regclass AND a.attname = $2 AND t.typtype = 'e'`,
        [tabla, origen],
      )) as { typname: string; nspname: string }[];
      if (tipos.length !== 1)
        throw new Error('El rol del usuario debe ser un enum PostgreSQL');
      const tipo = tipos[0];
      const tipoSql = `${quote(tipo.nspname)}.${quote(tipo.typname)}`;
      const desde = revertir ? 'usuario' : 'user';
      const hasta = revertir ? 'user' : 'usuario';
      const valores = (await q.query(
        `SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
         JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = $1 AND t.typname = $2`,
        [tipo.nspname, tipo.typname],
      )) as { enumlabel: string }[];
      if (valores.some((v) => v.enumlabel === desde)) {
        await q.query(
          `ALTER TYPE ${tipoSql} RENAME VALUE '${desde}' TO '${hasta}'`,
        );
      }
      const nombreTipo = revertir ? 'usuarios_role_enum' : 'usuarios_rol_enum';
      if (tipo.typname !== nombreTipo)
        await q.query(`ALTER TYPE ${tipoSql} RENAME TO ${quote(nombreTipo)}`);
      await q.query(
        `ALTER TABLE ${tabla} RENAME COLUMN ${quote(origen)} TO ${quote(destino)}`,
      );
    }
    const fechaOrigen = revertir ? 'creadoEn' : 'createdAt';
    const fechaDestino = revertir ? 'createdAt' : 'creadoEn';
    if (await q.hasColumn(`${schema}.usuarios`, fechaOrigen)) {
      if (await q.hasColumn(`${schema}.usuarios`, fechaDestino))
        throw new Error('Existen ambas columnas de fecha');
      await q.query(
        `ALTER TABLE ${tabla} RENAME COLUMN ${quote(fechaOrigen)} TO ${quote(fechaDestino)}`,
      );
    }
  }
  async up(queryRunner: QueryRunner): Promise<void> {
    await this.renombrar(queryRunner, false);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await this.renombrar(queryRunner, true);
  }
}
