import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { CacheService } from './cache.service';

// import { type CacheValues } from '../../dist/cache/interfaces/cache_values.interface';

@Controller('cache')
export class CacheController {
  constructor(private readonly cacheService: CacheService) {}

  @Post()
  create(@Body() cacheValues: any ) {
    return this.cacheService.setIntoCache(cacheValues)
  }

  @Get(':key')
  findOne(@Param('key') key: string) {
    return this.cacheService.getValues(key);
  }

  // @Patch(':id')
  // update(@Param('id') id: string, @Body() updateCacheDto: UpdateCacheDto) {
  //   return this.cacheService.update(+id, updateCacheDto);
  // }

  @Delete(':key')
  remove(@Param('key') key: string) {
    return this.cacheService.deleteKey(key);
  }

   @Delete('')
  flush() {
    return this.cacheService.cleanCache();
  }
}
