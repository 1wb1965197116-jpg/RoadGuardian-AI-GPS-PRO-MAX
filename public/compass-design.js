'use strict';
(()=>{const theme=document.getElementById('themeToggle');theme.onclick=()=>{const day=document.body.classList.toggle('compass-day');theme.textContent=day?'Night mode':'Day mode';};})();
