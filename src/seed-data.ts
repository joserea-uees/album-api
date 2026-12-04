import { DataSource } from 'typeorm';
import bcrypt from 'bcryptjs';
import { Foto } from './fotos/entities/foto.entity.js';
import { Album } from './albumes/entities/album.entity.js';
import { Etiqueta } from './fotos/entities/etiqueta.entity.js';
import { Usuario, Rol } from './usuarios/entities/usuario.entity.js';

export async function cargarDatos(ds: DataSource): Promise<void> {
  await ds.transaction(async (manager) => {
    const schema = (ds.options as { schema?: string }).schema ?? 'public';
    const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';
    const tablas = ['fotos_etiquetas', 'fotos', 'etiquetas', 'albumes']
      .map((name) => `${quote(schema)}.${quote(name)}`)
      .join(', ');
    await manager.query(`TRUNCATE ${tablas} RESTART IDENTITY CASCADE`);
    const usuarios = manager.getRepository(Usuario);
    let admin = await usuarios.findOneBy({ email: 'admin@album.com' });
    if (!admin) {
      admin = await usuarios.save({
        nombre: 'Administrador',
        email: 'admin@album.com',
        password: await bcrypt.hash('Admin12345', 10),
        rol: Rol.ADMIN,
      });
    } else if (admin.rol !== Rol.ADMIN) {
      throw new Error(
        'admin@album.com ya existe sin rol admin; no se modificó su cuenta',
      );
    }
    const albumes = await manager
      .getRepository(Album)
      .save(
        ['Viajes', 'Guayaquil', 'Naturaleza'].map((nombre) => ({ nombre })),
      );
    const etiquetas = await manager.getRepository(Etiqueta).save(
      ['playa', 'ciudad', 'noche', 'cielo', 'montaña', 'río'].map((texto) => ({
        texto,
      })),
    );
    const azar = <T>(lista: T[]): T =>
      lista[Math.floor(Math.random() * lista.length)];

    for (let i = 1; i <= 20; i++) {
      await manager.getRepository(Foto).save({
        titulo: `Foto ${i}`,
        descripcion: `Descripción de la foto ${i}`,
        fotografo: i % 2 === 0 ? `Fotógrafo ${i}` : null,
        calificacion: Math.round(Math.random() * 50) / 10,
        ruta: `https://picsum.photos/id/${i * 10}/600/400`,
        autor: admin,
        album: azar(albumes),
        etiquetas: [...new Set([azar(etiquetas), azar(etiquetas)])],
      });
    }
  });
}
