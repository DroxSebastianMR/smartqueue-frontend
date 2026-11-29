import { ApiProperty } from "@nestjs/swagger";

export class DemoQueueResponseDto {
  @ApiProperty() created!: number;
  @ApiProperty() admittedNow!: number;
  @ApiProperty() total!: number;
  @ApiProperty() waiting!: number;
  @ApiProperty() admitted!: number;
  @ApiProperty() waitingPercentage!: number;
  @ApiProperty() admittedPercentage!: number;
  @ApiProperty() fifoIntegrityPercentage!: number;
  @ApiProperty() lastTurn!: number;
}
