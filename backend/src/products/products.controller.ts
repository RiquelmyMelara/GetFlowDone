import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/jwt.strategy';
import { ConfigureProductDto } from './dto/configure-product.dto';
import { ProductsService } from './products.service';

@Controller('products')
@UseGuards(JwtAuthGuard)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser) {
    return { products: await this.products.list(user.userId) };
  }

  @Post('config')
  @HttpCode(HttpStatus.OK)
  async configure(@CurrentUser() user: AuthenticatedUser, @Body() dto: ConfigureProductDto) {
    const product = await this.products.configure(user.userId, dto);
    return { message: 'Product configured', product };
  }
}
