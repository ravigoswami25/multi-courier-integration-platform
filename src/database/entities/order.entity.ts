import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum';
import { TrackingHistory } from './tracking-history.entity';

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'varchar', unique: true })
  orderId: string;

  @Column({ name: 'courier_partner', type: 'varchar' })
  courierPartner: string;

  @Column({ name: 'courier_order_id', type: 'varchar', nullable: true })
  courierOrderId?: string;

  @Column({ name: 'awb_number', type: 'varchar', nullable: true })
  awbNumber?: string;

  @Column({ type: 'varchar', default: ShipmentStatus.CREATED })
  status: ShipmentStatus;

  @Column({ name: 'request_payload', type: 'simple-json' })
  requestPayload: Record<string, unknown>;

  @Column({ name: 'response_payload', type: 'simple-json', nullable: true })
  responsePayload?: Record<string, unknown>;

  @Column({ name: 'last_error', type: 'simple-json', nullable: true })
  lastError?: Record<string, unknown>;

  @OneToMany(() => TrackingHistory, (history) => history.order)
  trackingHistory: TrackingHistory[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
