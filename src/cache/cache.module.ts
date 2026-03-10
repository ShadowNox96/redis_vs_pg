import { Module } from '@nestjs/common';
import { CacheService } from './cache.service';
import { CacheController } from './cache.controller';
import { PostgresCacheRepository } from './repositories/pg_cache.respository';
import { CACHE_REPOSITORY } from './interfaces/cache.interface';
import { RedisModule } from '@nestjs-modules/ioredis';
import { RedisCacheRepository } from './repositories/redis_cache.respository';

@Module({
  controllers: [CacheController],
  imports: [
    RedisModule.forRoot({
          type: 'single', 
          url: 'redis://:admin@localhost:6379'
        })
  ],
  providers: [
    CacheService, 
    RedisCacheRepository,  {
      provide: CACHE_REPOSITORY, 
      useExisting: RedisCacheRepository
    }
  ],
  exports: [ CACHE_REPOSITORY ]
})
export class CacheModule {}
