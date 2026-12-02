import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import { RegistroDto } from './dto/registro.dto.js';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly jwtService: JwtService,
  ) {}

  async registro({ nombre, email, password }: RegistroDto) {
    const hash = await bcrypt.hash(password, 10);
    return this.usuariosService.create({ nombre, email, password: hash });
  }

  async login({ email, password }: LoginDto) {
    const usuario = await this.usuariosService.findByEmailConPassword(email);
    if (!usuario || !(await bcrypt.compare(password, usuario.password))) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }
    const payload = {
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.role,
    };
    return { access_token: await this.jwtService.signAsync(payload) };
  }
}
