import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum';
import { Order } from './order.entity';

@Entity('tracking_history')
export class TrackingHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'varchar' })
  orderInternalId: string;

  @ManyToOne(() => Order, (order) => order.trackingHistory, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({ type: 'varchar' })
  status: ShipmentStatus;

  @Column({ name: 'raw_payload', type: 'simple-json' })
  rawPayload: Record<string, unknown>;

  @CreateDateColumn({ name: 'recorded_at' })
  recordedAt: Date;
}
