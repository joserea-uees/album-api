# Reto de sesión 6: comparar autenticación

Se conserva la implementación explicada en clase con `@nestjs/jwt`, bcryptjs,
AuthGuard, RolesGuard, `@Public()`, `@Roles()` y `@UsuarioActual()`.
El reto pide investigar la alternativa, no sustituir el flujo de los pasos 32–40.

| Aspecto           | Implementación del curso                                   | `@nestjs/authentication`                                                                  |
| ----------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Guard             | AuthGuard propio registrado con APP_GUARD                  | Registra un guard global y proveedores de credenciales                                    |
| Usuario actual    | Payload JWT en request.usuario y decorador propio          | Contexto y decoradores del paquete; la aplicación sigue definiendo cómo cargar usuarios   |
| Contraseñas       | bcrypt.hash con coste 10 y bcrypt.compare                  | PasswordHasher con scrypt de Node.js                                                      |
| Sesión            | JWT firmado con expiración, sin almacenamiento de sesiones | Incluye sesiones de servidor y tokens de acceso/refresco con almacenamiento configurable  |
| Otras capacidades | No forman parte del ejercicio                              | Verificación de correo, recuperación, TOTP, magic links, OIDC y API keys                  |
| Datos             | Usuarios en TypeORM; JWT se verifica con JWT_SECRET        | La aplicación implementa los stores documentados para guardar el estado                   |
| Roles             | RolesGuard propio, devuelve 403                            | La autorización requiere sus propias reglas; autenticarse no concede permisos por sí solo |

Para este ejercicio el flujo propio permite explicar firma, expiración, 401 y 403
sin cambiar los endpoints que consume Angular. Migrar al paquete requeriría adaptar
proveedores, almacenamiento, decoradores y pruebas; no es solamente cambiar el import.
La versión 0.x mencionada por las diapositivas corresponde al contexto del material,
no se toma como una versión vigente comprobada.

Fuente primaria consultada: [documentación oficial de autenticación de NestJS](https://docs.nestjs.com/security/authentication).
