import { createStore } from "../domain/inventory.js";

export function createMemoryRepository() {
  const store = createStore();

  return {
    getStore() {
      return store;
    },
  };
}
