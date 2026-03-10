import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CacheModule } from './cache/cache.module';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    CacheModule, 
    // TypeOrmModule.forRoot({
    //   type: 'postgres', 
    //   host: 'localhost', 
    //   port: 5432, 
    //   username: 'postgres', 
    //   password: 'master', 
    //   database: 'cache_db', 
    //   // autoLoadEntities: true
    // }), 
  
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
