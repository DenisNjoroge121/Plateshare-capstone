async claimBatch(claimantId: string, batchId: string, quantity: number) {
  return this.prisma.$transaction(async (tx) => {
    const batch = await tx.foodBatch.findUnique({ where: { id: batchId } });
    if (!batch) throw new NotFoundException('Batch not found');
    if (batch.expiresAt < new Date()) throw new BadRequestException('Batch has expired');
    if (batch.quantityAvailable < quantity) {
      throw new BadRequestException('Insufficient portions available');
    }

    await tx.foodBatch.update({
      where: { id: batchId },
      data: { quantityAvailable: { decrement: quantity } },
    });

    return tx.reservation.create({
      data: {
        batchId,
        claimantId,
        quantity,
        holdUntil: new Date(Date.now() + 30 * 60 * 1000), // 30-min pickup hold
      },
    });
  });
}