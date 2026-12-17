import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { API_PREFIX, configureApp } from './app.setup';
import { AUTH_COOKIE } from './common/auth-user';
import { AppConfig } from './config/app-config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  app.enableShutdownHooks();

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Eventify API')
      .setDescription('Event discovery & ticket booking — API contract v1')
      .setVersion('0.1.0')
      .addCookieAuth(AUTH_COOKIE)
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('api/docs', app, document);

  const { port } = app.get(AppConfig);
  await app.listen(port);
  Logger.log(`API ready on http://localhost:${port}/${API_PREFIX} (docs: /api/docs)`, 'Bootstrap');
}

void bootstrap();
