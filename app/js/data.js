// Catálogo de productos de CafeTech (precios en MXN, IVA incluido)
const CATEGORIES = ["Todos", "Calientes", "Fríos", "Panadería", "Snacks"];

const PRODUCTS = [
  { id: "c01", name: "Americano", cat: "Calientes", price: 35, emoji: "☕", desc: "Espresso doble con agua caliente. 12 oz." },
  { id: "c02", name: "Espresso", cat: "Calientes", price: 30, emoji: "☕", desc: "Shot doble de café de Chiapas." },
  { id: "c03", name: "Capuchino", cat: "Calientes", price: 48, emoji: "☕", desc: "Espresso, leche vaporizada y espuma." },
  { id: "c04", name: "Latte", cat: "Calientes", price: 50, emoji: "🥛", desc: "Espresso con leche cremosa. 12 oz." },
  { id: "c05", name: "Mocha", cat: "Calientes", price: 55, emoji: "🍫", desc: "Latte con chocolate semiamargo." },
  { id: "c06", name: "Chocolate caliente", cat: "Calientes", price: 45, emoji: "🍫", desc: "Chocolate de mesa oaxaqueño." },
  { id: "f01", name: "Cold brew", cat: "Fríos", price: 52, emoji: "🥤", desc: "Extracción en frío de 18 horas." },
  { id: "f02", name: "Frappé de caramelo", cat: "Fríos", price: 62, emoji: "🍨", desc: "Café, hielo, leche y caramelo." },
  { id: "f03", name: "Latte helado", cat: "Fríos", price: 55, emoji: "🥛", desc: "Espresso, leche fría y hielo." },
  { id: "f04", name: "Limonada mineral", cat: "Fríos", price: 38, emoji: "🍋", desc: "Limón natural y agua mineral." },
  { id: "p01", name: "Concha", cat: "Panadería", price: 20, emoji: "🍞", desc: "Pan dulce tradicional del día." },
  { id: "p02", name: "Croissant", cat: "Panadería", price: 32, emoji: "🥐", desc: "Hojaldre de mantequilla." },
  { id: "p03", name: "Muffin de arándano", cat: "Panadería", price: 35, emoji: "🧁", desc: "Horneado esta mañana." },
  { id: "s01", name: "Sándwich de pavo", cat: "Snacks", price: 68, emoji: "🥪", desc: "Pan integral, pavo, queso y vegetales." },
  { id: "s02", name: "Bagel con queso crema", cat: "Snacks", price: 45, emoji: "🥯", desc: "Bagel tostado con queso crema." },
  { id: "s03", name: "Galleta de avena", cat: "Snacks", price: 18, emoji: "🍪", desc: "Avena, pasas y canela." }
];
