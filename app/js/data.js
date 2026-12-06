// Catálogo de productos de CafeTech (precios en MXN, IVA incluido)
const CATEGORIES = ["Todos", "Calientes", "Fríos", "Panadería", "Snacks"];

const PRODUCTS = [
  { id: "c01", name: "Americano", cat: "Calientes", price: 35, img: "img/c01.jpg", desc: "Espresso doble con agua caliente. 12 oz." },
  { id: "c02", name: "Espresso", cat: "Calientes", price: 30, img: "img/c02.jpg", desc: "Shot doble de café de Chiapas." },
  { id: "c03", name: "Capuchino", cat: "Calientes", price: 48, img: "img/c03.jpg", desc: "Espresso, leche vaporizada y espuma." },
  { id: "c04", name: "Latte", cat: "Calientes", price: 50, img: "img/c04.jpg", desc: "Espresso con leche cremosa. 12 oz." },
  { id: "c05", name: "Mocha", cat: "Calientes", price: 55, img: "img/c05.jpg", desc: "Latte con chocolate semiamargo." },
  { id: "c06", name: "Chocolate caliente", cat: "Calientes", price: 45, img: "img/c06.jpg", desc: "Chocolate de mesa oaxaqueño." },
  { id: "f01", name: "Cold brew", cat: "Fríos", price: 52, img: "img/f01.jpg", desc: "Extracción en frío de 18 horas." },
  { id: "f02", name: "Frappé de caramelo", cat: "Fríos", price: 62, img: "img/f02.jpg", desc: "Café, hielo, leche y caramelo." },
  { id: "f03", name: "Latte helado", cat: "Fríos", price: 55, img: "img/f03.jpg", desc: "Espresso, leche fría y hielo." },
  { id: "f04", name: "Limonada mineral", cat: "Fríos", price: 38, img: "img/f04.jpg", desc: "Limón natural y agua mineral." },
  { id: "p01", name: "Concha", cat: "Panadería", price: 20, img: "img/p01.jpg", desc: "Pan dulce tradicional del día." },
  { id: "p02", name: "Croissant", cat: "Panadería", price: 32, img: "img/p02.jpg", desc: "Hojaldre de mantequilla." },
  { id: "p03", name: "Muffin de arándano", cat: "Panadería", price: 35, img: "img/p03.jpg", desc: "Horneado esta mañana." },
  { id: "s01", name: "Sándwich de pavo", cat: "Snacks", price: 68, img: "img/s01.jpg", desc: "Pan integral, pavo, queso y vegetales." },
  { id: "s02", name: "Bagel con queso crema", cat: "Snacks", price: 45, img: "img/s02.jpg", desc: "Bagel tostado con queso crema." },
  { id: "s03", name: "Galleta de avena", cat: "Snacks", price: 18, img: "img/s03.jpg", desc: "Avena, pasas y canela." }
];
