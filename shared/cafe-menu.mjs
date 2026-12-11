export const CAFE_MENU_RECIPES = {
  lemon: { name: "Lemon blossoms", shape: "Flower", hint: "Glaze the cookies while they’re warm.", icing: "lemon",
    parts: [["Flour", "Butter", "Lemon zest"], ["Honey", "Vanilla", "Oats"]] },
  stars: { name: "Cocoa stars", shape: "Star", hint: "Give the stars time to firm up on the cooling rack.", icing: "rose",
    parts: [["Cocoa", "Flour", "Butter"], ["Vanilla", "Oats", "Cocoa"]] },
};
export const CAFE_ENDINGS = {
  take: { choice: "Save a cookie for later", result: "A cookie is packed for your next visit." },
  pip: { choice: "Leave a plate for Pip", result: "A little plate is waiting for Pip in the garden." },
  recipe: { choice: "Keep the recipe", result: "Your menu and recipe are in the shared scrapbook." },
};
export const LEMON_WARM_MS = 18000;
export const STARS_COOL_MS = 6500;
