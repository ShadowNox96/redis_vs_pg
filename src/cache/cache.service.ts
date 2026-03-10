import { Inject, Injectable } from '@nestjs/common';
import { CacheValues, CACHE_REPOSITORY, type ICacheRepository } from './interfaces';

@Injectable()
export class CacheService {
  private readonly TTLCACHE = 180;
  constructor(
    @Inject( CACHE_REPOSITORY )
    private readonly cache: ICacheRepository,
  ){

  }

  async setIntoCache(values: CacheValues): Promise<void> {
    await this.cache.set(values.key, values.value, this.TTLCACHE )
  }

  async getValues(key: string): Promise<Object | null>{
    const values = await this.cache.get<Object>(key)
    if(!values){
      return {
        response: null
      };
    }
    return values
  }

  async deleteKey(key: string): Promise<void> {
    await this.cache.del(key)
  }

  async cleanCache(): Promise<void>{
    await this.cache.flush();
  }
}
