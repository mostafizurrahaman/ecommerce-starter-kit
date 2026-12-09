import { and, eq, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db, type TDb } from "@/app/db";
import {
  cart_items,
  carts,
  categories,
  products,
  variants,
} from "@/app/db/schemas";
import { BadRequest, NotFoundError } from "@/app/errors";
import {
  formatCouponMoney,
  validateAndCalculateCouponDiscount,
} from "@/app/module/coupons/coupon.utils";
import {
  buildEmptyCartResponse,
  buildEnrichedCartResponse,
  getCartSubtotal,
  recalculateCartCoupon,
  type ICartActor,
} from "./cart.utils";
import type {
  TAddCartItemPayload,
  TApplyCartCouponPayload,
  TUpdateCartItemPayload,
} from "./cart.validations";

const findCartByActor = async (
  executor: Pick<TDb, "select">,
  actor: ICartActor,
) => {
  if (actor.userId) {
    const [userCart] = await executor
      .select()
      .from(carts)
      .where(eq(carts.userId, actor.userId))
      .limit(1);
    return userCart ?? null;
  }

  if (actor.sessionToken) {
    const [guestCart] = await executor
      .select()
      .from(carts)
      .where(
        and(
          eq(carts.sessionToken, actor.sessionToken),
          isNull(carts.userId),
        ),
      )
      .limit(1);
    return guestCart ?? null;
  }

  return null;
};

const getOrCreateCart = async (
  executor: Pick<TDb, "select" | "insert">,
  actor: ICartActor,
) => {
  const existing = await findCartByActor(executor, actor);
  if (existing) {
    return { cart: existing, newSessionToken: undefined };
  }

  if (actor.userId) {
    const [created] = await executor
      .insert(carts)
      .values({
        userId: actor.userId,
        discountAmount: "0.00",
      })
      .returning();

    return { cart: created!, newSessionToken: undefined };
  }

  const sessionToken = actor.sessionToken ?? nanoid(32);
  const [created] = await executor
    .insert(carts)
    .values({
      sessionToken,
      discountAmount: "0.00",
    })
    .returning();

  return {
    cart: created!,
    newSessionToken: actor.sessionToken ? undefined : sessionToken,
  };
};

const getMyCart = async (actor: ICartActor) => {
  const cart = await findCartByActor(db, actor);

  if (!cart) {
    return buildEmptyCartResponse(actor.sessionToken);
  }

  let couponRemovedReason: string | undefined;
  let activeCart = cart;

  if (cart.couponId) {
    const result = await recalculateCartCoupon(
      db,
      cart.id,
      actor.userId,
      cart.couponId,
    );
    couponRemovedReason = result.couponRemovedReason;

    const [refreshed] = await db
      .select()
      .from(carts)
      .where(eq(carts.id, cart.id))
      .limit(1);

    if (refreshed) {
      activeCart = refreshed;
    }
  }

  return buildEnrichedCartResponse(activeCart, couponRemovedReason);
};

const addItemToCart = async (
  actor: ICartActor,
  payload: TAddCartItemPayload,
) => {
  const { variantId, quantity } = payload;

  const [variantRow] = await db
    .select({
      id: variants.id,
      price: variants.price,
      stockQuantity: variants.stockQuantity,
      isVariantActive: variants.isActive,
      productStatus: products.status,
      categoryStatus: categories.status,
    })
    .from(variants)
    .innerJoin(products, eq(products.id, variants.productId))
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(eq(variants.id, variantId))
    .limit(1);

  if (!variantRow) {
    throw new NotFoundError("Product variant not found.");
  }

  if (
    variantRow.productStatus !== "active" ||
    variantRow.categoryStatus !== "active" ||
    !variantRow.isVariantActive
  ) {
    throw new BadRequest("This product variant is currently unavailable.");
  }

  if (variantRow.stockQuantity <= 0) {
    throw new BadRequest("This product variant is out of stock.");
  }

  const { cartId, newSessionToken, couponRemovedReason } =
    await db.transaction(async (tx) => {
      const { cart, newSessionToken: createdToken } = await getOrCreateCart(
        tx,
        actor,
      );

      const [existingItem] = await tx
        .select()
        .from(cart_items)
        .where(
          and(
            eq(cart_items.cartId, cart.id),
            eq(cart_items.variantId, variantRow.id),
          ),
        )
        .limit(1);

      const nextQuantity = (existingItem?.quantity ?? 0) + quantity;

      if (nextQuantity > variantRow.stockQuantity) {
        throw new BadRequest(
          `Only ${variantRow.stockQuantity} unit(s) available in stock.`,
        );
      }

      if (existingItem) {
        await tx
          .update(cart_items)
          .set({ quantity: nextQuantity })
          .where(eq(cart_items.id, existingItem.id));
      } else {
        await tx.insert(cart_items).values({
          cartId: cart.id,
          variantId: variantRow.id,
          quantity: nextQuantity,
        });
      }

      await tx
        .update(carts)
        .set({ updatedAt: new Date() })
        .where(eq(carts.id, cart.id));

      const couponResult = await recalculateCartCoupon(
        tx,
        cart.id,
        actor.userId,
        cart.couponId,
      );

      return {
        cartId: cart.id,
        newSessionToken: createdToken,
        couponRemovedReason: couponResult.couponRemovedReason,
      };
    });

  const [updatedCart] = await db
    .select()
    .from(carts)
    .where(eq(carts.id, cartId))
    .limit(1);

  const enrichedCart = await buildEnrichedCartResponse(
    updatedCart!,
    couponRemovedReason,
  );

  return {
    cart: enrichedCart,
    newSessionToken,
  };
};

const updateCartItemQuantity = async (
  actor: ICartActor,
  itemId: string,
  payload: TUpdateCartItemPayload,
) => {
  const cart = await findCartByActor(db, actor);
  if (!cart) {
    throw new NotFoundError("Cart not found.");
  }

  const [existingItem] = await db
    .select({
      id: cart_items.id,
      variantId: cart_items.variantId,
      stockQuantity: variants.stockQuantity,
      isVariantActive: variants.isActive,
      productStatus: products.status,
      categoryStatus: categories.status,
    })
    .from(cart_items)
    .innerJoin(variants, eq(variants.id, cart_items.variantId))
    .innerJoin(products, eq(products.id, variants.productId))
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(and(eq(cart_items.id, itemId), eq(cart_items.cartId, cart.id)))
    .limit(1);

  if (!existingItem) {
    throw new NotFoundError("Cart item not found.");
  }

  if (
    existingItem.productStatus !== "active" ||
    existingItem.categoryStatus !== "active" ||
    !existingItem.isVariantActive
  ) {
    throw new BadRequest("This product variant is currently unavailable.");
  }

  if (payload.quantity > existingItem.stockQuantity) {
    throw new BadRequest(
      `Only ${existingItem.stockQuantity} unit(s) available in stock.`,
    );
  }

  const couponRemovedReason = await db.transaction(async (tx) => {
    await tx
      .update(cart_items)
      .set({ quantity: payload.quantity })
      .where(eq(cart_items.id, existingItem.id));

    await tx
      .update(carts)
      .set({ updatedAt: new Date() })
      .where(eq(carts.id, cart.id));

    const res = await recalculateCartCoupon(
      tx,
      cart.id,
      actor.userId,
      cart.couponId,
    );
    return res.couponRemovedReason;
  });

  const [updatedCart] = await db
    .select()
    .from(carts)
    .where(eq(carts.id, cart.id))
    .limit(1);

  return buildEnrichedCartResponse(updatedCart!, couponRemovedReason);
};

const removeCartItem = async (actor: ICartActor, itemId: string) => {
  const cart = await findCartByActor(db, actor);
  if (!cart) {
    throw new NotFoundError("Cart not found.");
  }

  const couponRemovedReason = await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(cart_items)
      .where(and(eq(cart_items.id, itemId), eq(cart_items.cartId, cart.id)))
      .returning();

    if (!deleted) {
      throw new NotFoundError("Cart item not found.");
    }

    await tx
      .update(carts)
      .set({ updatedAt: new Date() })
      .where(eq(carts.id, cart.id));

    const res = await recalculateCartCoupon(
      tx,
      cart.id,
      actor.userId,
      cart.couponId,
    );
    return res.couponRemovedReason;
  });

  const [updatedCart] = await db
    .select()
    .from(carts)
    .where(eq(carts.id, cart.id))
    .limit(1);

  return buildEnrichedCartResponse(updatedCart!, couponRemovedReason);
};

const clearCart = async (actor: ICartActor) => {
  const cart = await findCartByActor(db, actor);
  if (!cart) {
    return buildEmptyCartResponse(actor.sessionToken);
  }

  const clearedCart = await db.transaction(async (tx) => {
    await tx.delete(cart_items).where(eq(cart_items.cartId, cart.id));

    const [updated] = await tx
      .update(carts)
      .set({
        couponId: null,
        discountAmount: "0.00",
        updatedAt: new Date(),
      })
      .where(eq(carts.id, cart.id))
      .returning();

    return updated!;
  });

  return buildEnrichedCartResponse(clearedCart);
};

const applyCouponToCart = async (
  actor: ICartActor,
  payload: TApplyCartCouponPayload,
) => {
  const cart = await findCartByActor(db, actor);
  if (!cart) {
    throw new NotFoundError("Cart is empty. Add items before applying a coupon.");
  }

  await db.transaction(async (tx) => {
    const subtotal = await getCartSubtotal(tx, cart.id);

    if (subtotal <= 0) {
      throw new BadRequest(
        "Cart has no available items to apply a coupon.",
      );
    }

    const { coupon, discountAmount } =
      await validateAndCalculateCouponDiscount({
        code: payload.code,
        subtotal,
        userId: actor.userId,
        guestPhone: payload.guestPhone,
        executor: tx,
      });

    await tx
      .update(carts)
      .set({
        couponId: coupon.id,
        discountAmount: formatCouponMoney(discountAmount),
        updatedAt: new Date(),
      })
      .where(eq(carts.id, cart.id));
  });

  const [updatedCart] = await db
    .select()
    .from(carts)
    .where(eq(carts.id, cart.id))
    .limit(1);

  return buildEnrichedCartResponse(updatedCart!);
};

const removeCouponFromCart = async (actor: ICartActor) => {
  const cart = await findCartByActor(db, actor);
  if (!cart) {
    throw new NotFoundError("Cart not found.");
  }

  const [updatedCart] = await db
    .update(carts)
    .set({
      couponId: null,
      discountAmount: "0.00",
      updatedAt: new Date(),
    })
    .where(eq(carts.id, cart.id))
    .returning();

  return buildEnrichedCartResponse(updatedCart!);
};

const mergeGuestCart = async (userId: string, sessionToken?: string) => {
  if (!sessionToken) {
    return getMyCart({ userId });
  }

  const { userCartId, couponRemovedReason } = await db.transaction(
    async (tx) => {
      const [guestCart] = await tx
        .select()
        .from(carts)
        .where(
          and(eq(carts.sessionToken, sessionToken), isNull(carts.userId)),
        )
        .limit(1);

      if (!guestCart) {
        const existingUserCart = await findCartByActor(tx, { userId });
        return {
          userCartId: existingUserCart?.id ?? null,
          couponRemovedReason: undefined,
        };
      }

      const { cart: userCart } = await getOrCreateCart(tx, { userId });

      const [guestItems, userItems] = await Promise.all([
        tx
          .select({
            id: cart_items.id,
            variantId: cart_items.variantId,
            quantity: cart_items.quantity,
            stockQuantity: variants.stockQuantity,
            isVariantActive: variants.isActive,
            productStatus: products.status,
            categoryStatus: categories.status,
          })
          .from(cart_items)
          .innerJoin(variants, eq(variants.id, cart_items.variantId))
          .innerJoin(products, eq(products.id, variants.productId))
          .innerJoin(categories, eq(categories.id, products.categoryId))
          .where(eq(cart_items.cartId, guestCart.id)),
        tx
          .select()
          .from(cart_items)
          .where(eq(cart_items.cartId, userCart.id)),
      ]);

      const userItemsByVariant = new Map(
        userItems.map((item) => [item.variantId, item]),
      );

      for (const guestItem of guestItems) {
        const isAvailable =
          guestItem.isVariantActive &&
          guestItem.productStatus === "active" &&
          guestItem.categoryStatus === "active" &&
          guestItem.stockQuantity > 0;

        if (!isAvailable) continue;

        const existingUserItem = userItemsByVariant.get(guestItem.variantId);
        if (existingUserItem) {
          const mergedQty = Math.min(
            existingUserItem.quantity + guestItem.quantity,
            guestItem.stockQuantity,
          );
          if (mergedQty !== existingUserItem.quantity) {
            await tx
              .update(cart_items)
              .set({ quantity: mergedQty })
              .where(eq(cart_items.id, existingUserItem.id));
          }
        } else {
          const cappedQty = Math.min(
            guestItem.quantity,
            guestItem.stockQuantity,
          );
          await tx.insert(cart_items).values({
            cartId: userCart.id,
            variantId: guestItem.variantId,
            quantity: cappedQty,
          });
        }
      }

      const effectiveCouponId = userCart.couponId ?? guestCart.couponId;
      if (!userCart.couponId && guestCart.couponId) {
        await tx
          .update(carts)
          .set({ couponId: guestCart.couponId, updatedAt: new Date() })
          .where(eq(carts.id, userCart.id));
      } else {
        await tx
          .update(carts)
          .set({ updatedAt: new Date() })
          .where(eq(carts.id, userCart.id));
      }

      await tx.delete(carts).where(eq(carts.id, guestCart.id));

      const couponResult = await recalculateCartCoupon(
        tx,
        userCart.id,
        userId,
        effectiveCouponId,
      );

      return {
        userCartId: userCart.id,
        couponRemovedReason: couponResult.couponRemovedReason,
      };
    },
  );

  if (!userCartId) {
    return buildEmptyCartResponse();
  }

  const [finalCart] = await db
    .select()
    .from(carts)
    .where(eq(carts.id, userCartId))
    .limit(1);

  return buildEnrichedCartResponse(finalCart!, couponRemovedReason);
};

export const cartServices = {
  getMyCart,
  addItemToCart,
  updateCartItemQuantity,
  removeCartItem,
  clearCart,
  applyCouponToCart,
  removeCouponFromCart,
  mergeGuestCart,
};
