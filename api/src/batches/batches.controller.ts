// api/src/batches/batches.controller.ts
import { Controller, Get, Post, Body, UseGuards, Req, SetMetadata } from '@nestjs/common';
import { IsString, IsInt, Min, IsNumber, IsOptional, IsDateString } from 'class-validator';
import { Role } from '@prisma/client';
import { BatchesService } from './batches.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, ROLES_KEY } from '../auth/roles.guard';

class CreateBatchDto {
  @IsString()
  title: string;

  @IsString()
  description: string;

  @IsInt()
  @Min(1)
  quantity: number;

  @IsOptional()
  @IsNumber()
  @Min(0.05)
  weightKgPerUnit?: number;

  @IsDateString()
  expiresAt: string;
}

@Controller('batches')
export class BatchesController {
  constructor(private batchesService: BatchesService) {}

  @Get()
  findAll() {
    return this.batchesService.findAllActive();
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @SetMetadata(ROLES_KEY, [Role.VENDOR])
  create(@Req() req: any, @Body() dto: CreateBatchDto) {
    return this.batchesService.create(req.user.userId, dto);
  }
}