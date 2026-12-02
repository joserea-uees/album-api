import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuario } from '../fotos/entities/usuario.entity.js';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuariosRepo: Repository<Usuario>,
  ) {}

  findByEmailConPassword(email: string) {
    return this.usuariosRepo.findOne({
      where: { email },
      select: {
        id: true,
        nombre: true,
        email: true,
        role: true,
        password: true,
      },
    });
  }

  findById(id: number) {
    return this.usuariosRepo.findOneBy({ id });
  }

  async create(datos: Pick<Usuario, 'nombre' | 'email' | 'password'>) {
    const usuario = await this.usuariosRepo.save(
      this.usuariosRepo.create(datos),
    );
    const { password: _password, ...sinPassword } = usuario;
    return sinPassword;
  }
}
