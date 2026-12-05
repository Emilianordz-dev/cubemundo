/* ============================================================================
 * Cubemundo — inventory.js
 * Pilas de objetos, inventario del jugador, cuadrícula de crafteo y horno.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;

  /* -------------------------------------------------------------------------
   * ItemStack
   * -----------------------------------------------------------------------*/
  class ItemStack {
    constructor(id, count = 1, damage = 0) {
      this.id = id;
      this.count = count;
      this.damage = damage || 0;
    }

    get def() {
      return VC.getItemDef(this.id);
    }

    get maxStack() {
      const def = this.def;
      return def ? (def.stack || VC.MAX_STACK) : VC.MAX_STACK;
    }

    get display() {
      const def = this.def;
      return def ? def.display : this.id;
    }

    clone() {
      return new ItemStack(this.id, this.count, this.damage);
    }

    isEmpty() {
      return !this.id || this.count <= 0;
    }

    canMerge(other) {
      if (!other || this.isEmpty() || other.isEmpty()) return false;
      if (this.id !== other.id) return false;
      if (this.maxStack <= 1) return false;
      if (this.damage !== other.damage) return false;
      return true;
    }

    split(amount) {
      const n = Math.min(amount, this.count);
      this.count -= n;
      return new ItemStack(this.id, n, this.damage);
    }

    toJSON() {
      const out = { id: this.id, count: this.count };
      if (this.damage) out.damage = this.damage;
      return out;
    }

    static fromJSON(data) {
      if (!data || !data.id || !data.count) return null;
      return new ItemStack(data.id, data.count, data.damage || 0);
    }
  }

  function stackFromJSON(data) {
    return ItemStack.fromJSON(data);
  }

  function makeStack(id, count = 1, damage = 0) {
    const def = VC.getItemDef(id);
    if (!def) return null;
    return new ItemStack(id, count, damage);
  }

  function canStacksMerge(a, b) {
    return !!(a && b && a.canMerge(b));
  }

  /* -------------------------------------------------------------------------
   * Inventory (36 slots: 0-8 hotbar, 9-35 mochila)
   * -----------------------------------------------------------------------*/
  class Inventory {
    constructor(size = VC.INVENTORY_SIZE) {
      this.size = size;
      this.slots = new Array(size).fill(null);
      this.selected = 0;
      this.version = 0;
    }

    touch() {
      this.version++;
    }

    getSlot(index) {
      return this.slots[index] || null;
    }

    setSlot(index, stack) {
      if (stack && stack.count <= 0) stack = null;
      this.slots[index] = stack || null;
      this.touch();
    }

    getSelected() {
      return this.slots[this.selected] || null;
    }

    setSelected(index) {
      this.selected = U.clamp(index, 0, VC.HOTBAR_SIZE - 1);
    }

    firstEmptySlot() {
      return this.slots.findIndex((s) => !s);
    }

    findItemSlot(id) {
      return this.slots.findIndex((s) => s && s.id === id);
    }

    countItem(id) {
      let count = 0;
      for (const s of this.slots) {
        if (s && s.id === id) count += s.count;
      }
      return count;
    }

    hasItem(id, count = 1) {
      return this.countItem(id) >= count;
    }

    /**
     * Añade una pila. Devuelve la cantidad que no cabía.
     * El objeto original no se modifica (se clona).
     */
    addStack(stack) {
      if (!stack || stack.count <= 0) return 0;
      let remaining = stack.count;
      const max = stack.maxStack;

      /* 1. Fusionar con pilas existentes. */
      if (max > 1) {
        for (let i = 0; i < this.size && remaining > 0; i++) {
          const slot = this.slots[i];
          if (!slot || !slot.canMerge(stack)) continue;
          const space = max - slot.count;
          if (space <= 0) continue;
          const move = Math.min(space, remaining);
          slot.count += move;
          remaining -= move;
        }
      }

      /* 2. Huecos vacíos, empezando por la barra rápida. */
      for (let i = 0; i < this.size && remaining > 0; i++) {
        if (this.slots[i]) continue;
        const move = Math.min(max, remaining);
        this.slots[i] = new ItemStack(stack.id, move, stack.damage);
        remaining -= move;
      }

      if (remaining !== stack.count) this.touch();
      return remaining;
    }

    addItem(id, count = 1, damage = 0) {
      return this.addStack(new ItemStack(id, count, damage));
    }

    /** Extrae hasta `count` unidades. Devuelve cuántas se extrajeron. */
    removeItem(id, count = 1) {
      let remaining = count;
      for (let i = 0; i < this.size && remaining > 0; i++) {
        const slot = this.slots[i];
        if (!slot || slot.id !== id) continue;
        const take = Math.min(slot.count, remaining);
        slot.count -= take;
        remaining -= take;
        if (slot.count <= 0) this.slots[i] = null;
      }
      if (remaining !== count) this.touch();
      return count - remaining;
    }

    removeFromSlot(index, count = 1) {
      const slot = this.slots[index];
      if (!slot) return null;
      const take = Math.min(count, slot.count);
      slot.count -= take;
      let result = new ItemStack(slot.id, take, slot.damage);
      if (slot.count <= 0) this.slots[index] = null;
      this.touch();
      return result;
    }

    /** Mueve/combina dos slots del inventario. Devuelve true si cambió algo. */
    moveSlot(from, to, amount = Infinity) {
      if (from === to) return false;
      const a = this.slots[from];
      if (!a) return false;
      const b = this.slots[to];
      if (!b) {
        const move = Math.min(amount, a.count);
        this.slots[to] = new ItemStack(a.id, move, a.damage);
        a.count -= move;
        if (a.count <= 0) this.slots[from] = null;
        this.touch();
        return true;
      }
      if (b.canMerge(a)) {
        const space = b.maxStack - b.count;
        if (space <= 0) return false;
        const move = Math.min(space, a.count, amount);
        b.count += move;
        a.count -= move;
        if (a.count <= 0) this.slots[from] = null;
        this.touch();
        return true;
      }
      if (a.count === amount || amount >= a.count) {
        this.slots[from] = b;
        this.slots[to] = a;
        this.touch();
        return true;
      }
      return false;
    }

    /** Shift-clic: mueve una pila a un rango concreto. */
    quickMove(index, rangeStart, rangeEnd) {
      const stack = this.slots[index];
      if (!stack) return false;
      let remaining = stack.count;
      const max = stack.maxStack;
      if (max > 1) {
        for (let i = rangeStart; i < rangeEnd && remaining > 0; i++) {
          const slot = this.slots[i];
          if (!slot || !slot.canMerge(stack)) continue;
          const space = max - slot.count;
          const move = Math.min(space, remaining);
          slot.count += move;
          remaining -= move;
        }
      }
      for (let i = rangeStart; i < rangeEnd && remaining > 0; i++) {
        if (this.slots[i]) continue;
        const move = Math.min(max, remaining);
        this.slots[i] = new ItemStack(stack.id, move, stack.damage);
        remaining -= move;
      }
      if (remaining === stack.count) return false;
      if (remaining <= 0) this.slots[index] = null;
      else stack.count = remaining;
      this.touch();
      return true;
    }

    clear() {
      this.slots.fill(null);
      this.touch();
    }

    serialize() {
      return {
        selected: this.selected,
        slots: this.slots.map((s) => (s ? s.toJSON() : null))
      };
    }

    load(data) {
      if (!data) return false;
      this.slots = new Array(this.size).fill(null);
      const incoming = data.slots || [];
      for (let i = 0; i < Math.min(this.size, incoming.length); i++) {
        this.slots[i] = stackFromJSON(incoming[i]);
      }
      this.selected = U.clamp(Number(data.selected) || 0, 0, VC.HOTBAR_SIZE - 1);
      this.touch();
      return true;
    }

    isEmpty() {
      return this.slots.every((s) => !s);
    }
  }

  /* -------------------------------------------------------------------------
   * Cuadrícula de crafteo
   * -----------------------------------------------------------------------*/
  class CraftingGrid {
    constructor(size = 2) {
      this.size = size;
      this.slots = new Array(size * size).fill(null);
    }

    getResult() {
      return VC.findCraftingResult(this.slots, this.size);
    }

    setSlot(index, stack) {
      if (stack && stack.count <= 0) stack = null;
      this.slots[index] = stack || null;
    }

    takeSlot(index, amount = Infinity) {
      const s = this.slots[index];
      if (!s) return null;
      const take = Math.min(amount, s.count);
      s.count -= take;
      const out = new ItemStack(s.id, take, s.damage);
      if (s.count <= 0) this.slots[index] = null;
      return out;
    }

    consumeOneOfEach() {
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (!s) continue;
        s.count--;
        if (s.count <= 0) this.slots[i] = null;
      }
    }

    /** Vacía la cuadrícula devolviendo sus objetos al inventario. */
    returnItems(inventory) {
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (!s) continue;
        const remaining = inventory.addStack(s);
        if (remaining > 0) {
          /* Si no cabe, se pierde lo mínimo posible; el jugador ya tiene 36 huecos. */
          if (VC.DEBUG) console.warn('Crafteo: no cabe', s.id, remaining);
        }
        this.slots[i] = null;
      }
    }

    clear() {
      this.slots.fill(null);
    }

    serialize() {
      return this.slots.map((s) => (s ? s.toJSON() : null));
    }

    load(data) {
      if (!Array.isArray(data)) return;
      this.slots = new Array(this.size * this.size).fill(null);
      for (let i = 0; i < this.slots.length; i++) {
        this.slots[i] = stackFromJSON(data[i]);
      }
    }
  }

  /* -------------------------------------------------------------------------
   * Horno
   * -----------------------------------------------------------------------*/
  class FurnaceData {
    constructor(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.slots = [null, null, null]; // entrada, combustible, salida
      this.burnTime = 0;
      this.burnTotal = 0;
      this.cookTime = 0;
      this.cookTotal = 10;
      this.visualLit = false;
    }

    get input() { return this.slots[0]; }
    set input(v) { this.slots[0] = v; }
    get fuel() { return this.slots[1]; }
    set fuel(v) { this.slots[1] = v; }
    get output() { return this.slots[2]; }
    set output(v) { this.slots[2] = v; }

    canSmelt() {
      const input = this.input;
      if (!input) return false;
      const recipe = VC.getSmeltingResult(input.id);
      if (!recipe) return false;
      if (!this.output) return true;
      if (this.output.id !== recipe.id) return false;
      return this.output.count + recipe.count <= this.output.maxStack;
    }

    consumeFuel() {
      const fuel = this.fuel;
      if (!fuel) return false;
      const seconds = VC.getFuelSeconds(fuel.id);
      if (seconds <= 0) return false;
      fuel.count--;
      if (fuel.count <= 0) this.fuel = null;
      this.burnTotal = seconds;
      this.burnTime = seconds;
      return true;
    }

    tick(dt) {
      let changed = false;
      if (this.burnTime > 0) {
        this.burnTime = Math.max(0, this.burnTime - dt);
        changed = true;
      }

      const recipe = this.input ? VC.getSmeltingResult(this.input.id) : null;
      const canCook = !!recipe && this.canSmelt();

      if (canCook && this.burnTime <= 0) {
        if (this.consumeFuel()) changed = true;
      }

      if (canCook && this.burnTime > 0) {
        this.cookTotal = recipe.time || 10;
        this.cookTime += dt;
        changed = true;
        if (this.cookTime >= this.cookTotal) {
          this.cookTime = 0;
          const input = this.input;
          if (input && this.canSmelt()) {
            input.count--;
            if (input.count <= 0) this.input = null;
            const smelted = VC.getSmeltingResult(recipe.id) || recipe;
            if (!this.output) this.output = new ItemStack(recipe.id, recipe.count);
            else this.output.count += recipe.count;
          }
        }
      } else if (!canCook) {
        if (this.cookTime > 0) {
          this.cookTime = Math.max(0, this.cookTime - dt * 2);
          changed = true;
        }
      }

      const lit = this.burnTime > 0;
      if (lit !== this.visualLit) {
        this.visualLit = lit;
        changed = true;
      }
      return changed;
    }

    isLit() {
      return this.burnTime > 0;
    }

    getCookProgress() {
      return this.cookTotal > 0 ? U.clamp(this.cookTime / this.cookTotal, 0, 1) : 0;
    }

    getBurnProgress() {
      return this.burnTotal > 0 ? U.clamp(this.burnTime / this.burnTotal, 0, 1) : 0;
    }

    serialize() {
      return {
        x: this.x, y: this.y, z: this.z,
        slots: this.slots.map((s) => (s ? s.toJSON() : null)),
        burnTime: this.burnTime,
        burnTotal: this.burnTotal,
        cookTime: this.cookTime,
        cookTotal: this.cookTotal
      };
    }

    static deserialize(data) {
      if (!data) return null;
      const f = new FurnaceData(data.x, data.y, data.z);
      f.slots = (data.slots || []).map(stackFromJSON);
      while (f.slots.length < 3) f.slots.push(null);
      f.burnTime = Number(data.burnTime) || 0;
      f.burnTotal = Number(data.burnTotal) || 0;
      f.cookTime = Number(data.cookTime) || 0;
      f.cookTotal = Number(data.cookTotal) || 10;
      f.visualLit = f.burnTime > 0;
      return f;
    }

    addInput(stack) {
      if (!stack) return;
      const recipe = VC.getSmeltingResult(stack.id);
      if (!recipe) return;
      if (!this.input) this.input = stack;
      else if (this.input.id === stack.id) this.input.count += stack.count;
    }
  }

  /* -------------------------------------------------------------------------
   * Utilidades de interfaz / contenedores
   * -----------------------------------------------------------------------*/
  function addStackToSlots(slots, stack) {
    if (!stack || stack.count <= 0) return 0;
    let remaining = stack.count;
    const max = stack.maxStack;
    if (max > 1) {
      for (let i = 0; i < slots.length && remaining > 0; i++) {
        const s = slots[i];
        if (!s || !s.canMerge(stack)) continue;
        const space = max - s.count;
        const move = Math.min(space, remaining);
        s.count += move;
        remaining -= move;
      }
    }
    for (let i = 0; i < slots.length && remaining > 0; i++) {
      if (slots[i]) continue;
      const move = Math.min(max, remaining);
      slots[i] = new ItemStack(stack.id, move, stack.damage);
      remaining -= move;
    }
    return remaining;
  }

  function removeItemsFromSlots(slots, id, count) {
    let remaining = count;
    for (let i = 0; i < slots.length && remaining > 0; i++) {
      const s = slots[i];
      if (!s || s.id !== id) continue;
      const take = Math.min(s.count, remaining);
      s.count -= take;
      remaining -= take;
      if (s.count <= 0) slots[i] = null;
    }
    return count - remaining;
  }

  function countItemsInSlots(slots, id) {
    let total = 0;
    for (const s of slots) if (s && s.id === id) total += s.count;
    return total;
  }

  function findItemInSlots(slots, id) {
    return slots.findIndex((s) => s && s.id === id);
  }

  function cloneSlots(slots) {
    return slots.map((s) => (s ? s.clone() : null));
  }

  function isSameItem(a, id) {
    return !!(a && a.id === id);
  }

  /* -------------------------------------------------------------------------
   * Exportar
   * -----------------------------------------------------------------------*/
  VC.ItemStack = ItemStack;
  VC.Inventory = Inventory;
  VC.CraftingGrid = CraftingGrid;
  VC.FurnaceData = FurnaceData;

  Object.assign(VC, {
    stackFromJSON,
    makeStack,
    canStacksMerge,
    addStackToSlots,
    removeItemsFromSlots,
    countItemsInSlots,
    findItemInSlots,
    cloneSlots,
    isSameItem
  });
})();
