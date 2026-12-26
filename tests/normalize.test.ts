import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTitle } from "../src/lib/normalize";

const same = [
  "Apple iPhone 17 Pro 256GB (Deep Blue)",
  "Apple iPhone 17 Pro 256GB - Deep Blue",
  "Apple iPhone 17 Pro 256GB Deep Blue",
];

test("the same phone matches across retailers", () => {
  const parsed = same.map((t) => parseTitle(t)!);
  for (const p of parsed) {
    assert.equal(p.key, "appleiphone17pro");
    assert.equal(p.storageGb, 256);
    assert.equal(p.colour, "Deep Blue");
    assert.equal(p.model, "iPhone 17 Pro");
  }
});

test("mobileciti spec lists", () => {
  const p = parseTitle("Samsung Galaxy S26+ Plus 5G (Dual Sim, 256GB/12GB, 6.7'', SM-S947B) - Sky Blue")!;
  assert.equal(p.key, "samsunggalaxys26plus");
  assert.equal(p.storageGb, 256);
  assert.equal(p.colour, "Sky Blue");
  assert.equal(parseTitle("Samsung Galaxy S26+ 512GB Sky Blue")!.key, "samsunggalaxys26plus");
});

test("nothing phone parentheses are part of the name", () => {
  const p = parseTitle("NOTHING Phone (3a) Pro 5G 256GB (Black)")!;
  assert.equal(p.model, "Phone (3a) Pro");
  assert.equal(p.colour, "Black");
  assert.equal(parseTitle("Nothing Phone (3a) Pro 256GB Black")!.key, p.key);
});

test("motorola and honor naming quirks", () => {
  assert.equal(parseTitle("Motorola g06 4G 64GB Tapestry Blue")!.key, parseTitle("Motorola moto g06 64GB - Blue")!.key);
  assert.equal(parseTitle("Honor Magic 8 Pro 512GB Sunrise Gold")!.key, parseTitle("HONOR Magic8 Pro 512GB - Black")!.key);
});

test("terabytes and 4G LTE", () => {
  assert.equal(parseTitle("Apple iPhone 17 Pro Max 1TB Cosmic Orange")!.storageGb, 1024);
  // Samsung sells the A17 4G and the A17 5G as two phones ($199 and $379 in 2026-11); the 4G is its own model.
  const p = parseTitle("Samsung Galaxy A17 4G LTE 128GB Black")!;
  assert.equal(p.model, "Galaxy A17 4G");
  assert.equal(p.colour, "Black");
  assert.equal(parseTitle("Samsung Galaxy A17 5G 128GB (Black)")!.model, "Galaxy A17");
  assert.equal(parseTitle("Samsung Galaxy A17 5G 128GB (Black)")!.key, parseTitle("Samsung Galaxy A17 128GB Black")!.key);
  assert.notEqual(parseTitle("Samsung Galaxy A17 4G 128GB (Black)")!.key, parseTitle("Samsung Galaxy A17 5G 128GB (Black)")!.key);
});

test("bundles are not the phone, and Enterprise Edition is its own SKU", () => {
  assert.equal(parseTitle("Apple iPhone 17 Pro Max 256GB (Deep Blue) with OtterBox Protection Bundle"), null);
  const e = parseTitle("Samsung Galaxy A17 5G 128GB Smartphone - Enterprise Edition")!;
  assert.equal(e.model, "Galaxy A17 Enterprise Edition");
  assert.equal(e.colour, "");
  assert.notEqual(e.key, parseTitle("Samsung Galaxy A17 5G 128GB (Black)")!.key);
  assert.equal(parseTitle("Samsung Galaxy A57 5G Enterprise Edition Awesome Grey 6.7\" 128GB 5G Unlocked & SIM Free Smartphone")!.model, "Galaxy A57 Enterprise Edition");
});

test("RAM/storage pairs are not part of the model", () => {
  assert.equal(parseTitle("Nokia C02 2/32GB Charcoal")!.model, "C02");
});

test("titles without storage parse only when allowed", () => {
  assert.equal(parseTitle("Samsung Galaxy S26 Plus"), null);
  const p = parseTitle("Samsung Galaxy S26 Plus", { allowNoStorage: true })!;
  assert.equal(p.key, "samsunggalaxys26plus");
  assert.equal(p.storageGb, 0);
  assert.equal(parseTitle("Samsung Google Pixel 10 Pro XL", { allowNoStorage: true })!.key, "googlepixel10proxl");
  assert.equal(parseTitle("Apple iPhone 17 Pro", { allowNoStorage: true })!.model, "iPhone 17 Pro");
});

test("screen sizes in names don't split a phone", () => {
  const k = parseTitle("Samsung Galaxy S26 Ultra 256GB Black")!.key;
  assert.equal(parseTitle('Samsung Galaxy 6.9" Galaxy S26 Ultra 256GB Black')!.key, k);
  assert.equal(parseTitle("Samsung Galaxy S25 Ultra 6.9in 256GB")!.key, parseTitle("Samsung Galaxy S25 Ultra 256GB")!.key);
  assert.equal(parseTitle('OPPO 6.32" Reno16 Pro 512GB')!.key, "opporeno16pro");
  assert.equal(parseTitle("Samsung Galaxy A16 6.7in FHD AMOLED 128GB")!.model, "Galaxy A16");
});

test("less common brands parse", () => {
  assert.equal(parseTitle("Ruio Titan 128GB Smart Phone - Black")!.brand, "RUIO");
  assert.equal(parseTitle("HUAWEI Pura 80 Pro 512GB - Black")!.brand, "Huawei");
  assert.equal(parseTitle("Meizu 22 256GB Grey")!.brand, "Meizu");
});

test("a colour written before the storage is a colour, not a model", () => {
  const p = parseTitle('Apple iPhone 17 Black 6.3" 256GB 5G Unlocked & SIM Free Smartphone')!;
  assert.equal(p.model, "iPhone 17");
  assert.equal(p.colour, "Black");
  assert.equal(p.key, parseTitle("Apple iPhone 17 256GB (Sage)")!.key);
  assert.equal(parseTitle("Samsung Galaxy S26 Ultra Phantom Black 512GB")!.model, "Galaxy S26 Ultra");
  // Only when a number or a model suffix is left: "Mist" is not on the colour list, so the name is left alone.
  assert.equal(parseTitle("Google Pixel 10 Pro Mist Blue 256GB")!.model, "Pixel 10 Pro Mist Blue");
});

test("one iPhone Duo, whatever a store adds to its name", () => {
  for (const [t, storage, colour] of [
    ["Apple iPhone Duo 256GB (Night Sky)", 256, "Night Sky"],
    ["Apple iPhone Duo Foldable Smartphone 256GB - Night Sky", 256, "Night Sky"],
    ["Apple iPhone Duo eSIM + eSIM Night Sky 256GB + 12GB RAM", 256, "Night Sky"],
    ["Apple iPhone Duo eSIM + eSIM Star White 1TB + 12GB RAM", 1024, "Star White"],
  ] as const) {
    const p = parseTitle(t)!;
    assert.equal(p.model, "iPhone Duo", t);
    assert.equal(p.key, "appleiphoneduo", t);
    assert.equal(p.storageGb, storage, t);
    assert.equal(p.colour, colour, t);
  }
});
