import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { RegistroDto } from './dto/registro.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { Public } from './decorators.js';
import { AuthGuard } from './auth.guard.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usuariosService: UsuariosService,
  ) {}

  @Public()
  @Post('registro')
  registro(@Body() datos: RegistroDto) {
    return this.authService.registro(datos);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() datos: LoginDto) {
    return this.authService.login(datos);
  }

  @Get('perfil')
  @UseGuards(AuthGuard)
  perfil(@Req() req: { usuario: { sub: number } }) {
    return this.usuariosService.findById(req.usuario.sub);
  }
}
