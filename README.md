<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## Inicio de sesión (`POST /auth/login`)

Cuerpo JSON `{ mail, password, role }`, con `role` igual a `author`, `reviewer` o `administrator`.
Responde `{ accessToken, user }`. El token (`JWT_SECRET`, vence en `JWT_EXPIRATION`, por defecto `1d`)
solo lleva el rol con que se entró. Errores: 400 datos inválidos · 401 correo o contraseña incorrectos ·
403 sin ese rol o cuenta desactivada.

Usuarios de prueba (contraseña `Prueba123!`): `npm run dev:seed-users` crea
`autor.prueba@sirec.dev`, `revisor.prueba@sirec.dev`, `admin.prueba@sirec.dev` y
`autor.revisor.prueba@sirec.dev` (autor y revisor) en la BD del `.env`.

## HU-01 Crear proyecto (`POST /projects`)

Módulo `src/projects` (diseño en *trazabilidad.pdf*). Requiere `Authorization: Bearer <token>`
y un formulario `multipart/form-data` con `projectName`, `projectDescription` (opcional) y `file` (PDF ≤ 10 MB).

| Respuesta | Cuándo |
|---|---|
| 201 | Proyecto creado en estado `open` con su documento v1 |
| 400 | Título inválido (5–200 caracteres) o falta el archivo |
| 401 | Sin sesión o token inválido |
| 403 | El usuario no está registrado como autor |
| 409 | El autor ya tiene un proyecto abierto con ese título |
| 413 | El PDF pesa más de 10 MB |
| 415 | El archivo no es un PDF real |

### Consulta (apoyo a HU-01)

| Ruta | Qué hace |
|---|---|
| `GET /projects/mine` | Proyectos del autor con sesión, el más reciente primero, con sus versiones |
| `GET /projects/:projectId/documents/:versionNumber` | El PDF de esa versión; 404 si no existe o es de otro autor |

Variables de entorno nuevas: `JWT_SECRET` (firma del token; el payload es `{ sub: uid, mail, roles }`)
y `FILE_STORAGE_DIR` (carpeta de los manuscritos, por defecto `uploads/`).

El esquema (tablas `project` y `document`, índice `ux_project_open_title_by_author`) vive en
`00-SIREC-infraestructure`, rama `ingSoftware`.

### Pruebas

```bash
npm test                    # unitarias
npm run test:db:up          # PostgreSQL de pruebas en el puerto 5433 (Docker)
npm run test:e2e            # integración PR-01 … PR-08
npm run test:db:down
```

Las pruebas de integración crean el esquema aplicando los changesets de
`../00-SIREC-infraestructure/liquibase` (se puede cambiar con `SIREC_INFRA_DIR`).
