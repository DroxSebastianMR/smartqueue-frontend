import { Body, Controller, Get, Param, Post, Put, UseGuards } from "@nestjs/common";
import { Permissions } from "@/modules/auth/decorators/permissions.decorator";
import { Permission } from "@/modules/auth/enums/permission.enum";
import { AccessTokenGuard } from "@/modules/auth/guards/access-token.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { SaveConcessionCategoryDto, SaveConcessionProductDto } from "../dto/manage-concession.dto";
import { AdminConcessionsService } from "../services/admin-concessions.service";

@UseGuards(AccessTokenGuard, PermissionsGuard)
@Permissions(Permission.CINEMA_MANAGE_GLOBAL)
@Controller("admin/concessions")
export class AdminConcessionsController {
  constructor(private readonly concessions: AdminConcessionsService) {}

  @Get()
  catalog() { return this.concessions.catalog(); }

  @Post("categories")
  createCategory(@Body() input: SaveConcessionCategoryDto) { return this.concessions.saveCategory(input); }

  @Put("categories/:code")
  updateCategory(@Param("code") code: string, @Body() input: SaveConcessionCategoryDto) {
    return this.concessions.saveCategory(input, code);
  }

  @Post("products")
  createProduct(@Body() input: SaveConcessionProductDto) { return this.concessions.saveProduct(input); }

  @Put("products/:id")
  updateProduct(@Param("id") id: string, @Body() input: SaveConcessionProductDto) {
    return this.concessions.saveProduct(input, id);
  }
}
