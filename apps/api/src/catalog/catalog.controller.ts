import { Controller, Get, Query } from '@nestjs/common';
import { SearchCatalogQueryDto } from './dto/search-catalog-query.dto.js';
import { CatalogService } from './catalog.service.js';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('search')
  search(@Query() query: SearchCatalogQueryDto) {
    return this.catalog.search(query.q, query.mediaType);
  }
}
