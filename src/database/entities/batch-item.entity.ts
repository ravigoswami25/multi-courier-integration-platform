import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BatchItemStatus } from '../../common/enums/batch-item-status.enum';
import { Batch } from './batch.entity';
import { Order } from './order.entity';

@Entity('batch_items')
export class BatchItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'batch_id', type: 'varchar' })
  batchId: string;

  @ManyToOne(() => Batch, (batch) => batch.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'batch_id' })
  batch: Batch;

  @Column({ name: 'order_id', type: 'varchar' })
  orderId: string;

  @Column({ name: 'internal_order_id', type: 'varchar', nullable: true })
  internalOrderId?: string;

  @ManyToOne(() => Order, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'internal_order_id' })
  order?: Order;

  @Column({ type: 'varchar', default: BatchItemStatus.PENDING })
  status: BatchItemStatus;

  @Column({ type: 'simple-json', nullable: true })
  error?: Record<string, unknown>;

  @Column({ type: 'simple-json', nullable: true })
  result?: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
