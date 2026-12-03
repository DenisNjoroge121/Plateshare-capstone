// api/src/reservations/reservations.controller.ts
import { Controller, Get, Post, Patch, Param, Body, UseGuards, Req } from '@nestjs/common';
import { IsUUID, IsInt, Min } from 'class-validator';
import { ReservationsService } from './reservations.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

class CreateReservationDto {
  @IsUUID()
  batchId: string;

  @IsInt()
  @Min(1)
  quantity: number;
}

@Controller('reservations')
export class ReservationsController {
  constructor(private reservationsService: ReservationsService) {}

  @Get('impact')
  getImpact() {
    return this.reservationsService.getImpactSummary();
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  findMine(@Req() req: any) {
    return this.reservationsService.findMine(req.user.userId);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  claim(@Req() req: any, @Body() dto: CreateReservationDto) {
    return this.reservationsService.claimBatch(req.user.userId, dto.batchId, dto.quantity);
  }

  @Patch(':id/pickup')
  @UseGuards(JwtAuthGuard)
  pickup(@Param('id') id: string, @Req() req: any) {
    return this.reservationsService.markPickedUp(id, req.user.userId);
  }
}