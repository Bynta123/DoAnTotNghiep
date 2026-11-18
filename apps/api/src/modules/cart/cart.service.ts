import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Combo } from '../combos/combo.entity';
import { Dish } from '../menu/dish.entity';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { CartItem } from './cart-item.entity';
import { Cart } from './cart.entity';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    @InjectRepository(CartItem)
    private readonly cartItemRepository: Repository<CartItem>,
    @InjectRepository(Dish)
    private readonly dishRepository: Repository<Dish>,
    @InjectRepository(Combo)
    private readonly comboRepository: Repository<Combo>,
  ) {}

  private async getOrCreateCart(userId: string): Promise<Cart> {
    let cart = await this.cartRepository.findOne({ where: { userId } });
    if (!cart) {
      cart = await this.cartRepository.save(
        this.cartRepository.create({ userId }),
      );
    }
    return cart;
  }

  async getCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    const items = await this.cartItemRepository.find({
      where: { cartId: cart.id },
      relations: ['dish', 'dish.images', 'combo'],
      order: { createdAt: 'ASC' },
    });

    let subtotal = 0;
    for (const item of items) {
      const unit = this.unitPrice(item);
      subtotal += unit * item.quantity;
    }

    return { cartId: cart.id, items, subtotal, itemCount: items.length };
  }

  private unitPrice(item: CartItem): number {
    if (item.dish) {
      return Number(item.dish.price);
    }
    if (item.combo) {
      return Number(item.combo.price);
    }
    return 0;
  }

  async addItem(userId: string, dto: AddCartItemDto) {
    const hasDish = !!dto.dishId;
    const hasCombo = !!dto.comboId;
    if (hasDish === hasCombo) {
      throw new BadRequestException(
        'Phải chọn món (dishId) hoặc combo (comboId), không được cả hai',
      );
    }

    const cart = await this.getOrCreateCart(userId);
    const quantity = dto.quantity ?? 1;

    if (dto.dishId) {
      const dish = await this.dishRepository.findOne({
        where: { id: dto.dishId, isActive: true },
      });
      if (!dish || !dish.isAvailable) {
        throw new BadRequestException('Món không tồn tại hoặc đã hết hàng');
      }

      const existing = await this.cartItemRepository.findOne({
        where: {
          cartId: cart.id,
          dishId: dto.dishId,
          note: dto.note ?? undefined,
        },
      });

      if (existing) {
        existing.quantity += quantity;
        await this.cartItemRepository.save(existing);
        return this.getCart(userId);
      }

      await this.cartItemRepository.save(
        this.cartItemRepository.create({
          cartId: cart.id,
          dishId: dto.dishId,
          quantity,
          ...(dto.note ? { note: dto.note } : {}),
        }),
      );
    } else if (dto.comboId) {
      const combo = await this.comboRepository.findOne({
        where: { id: dto.comboId, isActive: true },
      });
      if (!combo) {
        throw new BadRequestException('Combo không tồn tại hoặc đã ngưng bán');
      }

      const existing = await this.cartItemRepository.findOne({
        where: {
          cartId: cart.id,
          comboId: dto.comboId,
          note: dto.note ?? undefined,
        },
      });

      if (existing) {
        existing.quantity += quantity;
        await this.cartItemRepository.save(existing);
        return this.getCart(userId);
      }

      await this.cartItemRepository.save(
        this.cartItemRepository.create({
          cartId: cart.id,
          comboId: dto.comboId,
          quantity,
          ...(dto.note ? { note: dto.note } : {}),
        }),
      );
    }

    return this.getCart(userId);
  }

  async updateItem(userId: string, itemId: string, dto: UpdateCartItemDto) {
    const cart = await this.getOrCreateCart(userId);
    const item = await this.cartItemRepository.findOne({
      where: { id: itemId, cartId: cart.id },
    });
    if (!item) {
      throw new NotFoundException('Không tìm thấy dòng giỏ hàng');
    }

    if (dto.quantity !== undefined) {
      item.quantity = dto.quantity;
    }
    if (dto.note !== undefined) {
      item.note = dto.note;
    }

    await this.cartItemRepository.save(item);
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string) {
    const cart = await this.getOrCreateCart(userId);
    const item = await this.cartItemRepository.findOne({
      where: { id: itemId, cartId: cart.id },
    });
    if (!item) {
      throw new NotFoundException('Không tìm thấy dòng giỏ hàng');
    }
    await this.cartItemRepository.remove(item);
    return this.getCart(userId);
  }

  async clearCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    await this.cartItemRepository.delete({ cartId: cart.id });
  }
}
