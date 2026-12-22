// Appliqué avant l'affichage pour éviter un flash de la mauvaise couleur.
var t = localStorage.getItem('cf-theme')
if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t
