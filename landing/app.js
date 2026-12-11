<script>
(function(){
"use strict";

/* Las flechas eligen el tramo; el video lo reproduce entero solo y se detiene.
   Cada tramo son los 8,04 s completos del clip más 0,2 s de negro: ese
   colchón es el seguro contra el salto al tramo siguiente. */
/* Tiempos MEDIDOS del propio archivo con detección de negros, no calculados:
   el filtro fps=24 deja los clips en 8,042 s y no en 8,096, y ese desfase
   acumulado metía la congelación dentro del negro. */
const T0  = [0,    8.292, 16.542, 24.792, 33.042, 41.292];  // arranque de cada tramo
const FIN = [7.98, 16.23, 24.48,  32.73,  40.98,  49.23];   // último fotograma con imagen
/* Punto exacto al que salta cada flecha. Normalmente t0 + 0,02 vale, pero el
   salto tiene que caer en un fotograma clave: si cae antes de uno, el
   navegador está obligado a bajar y descomponer el video desde la clave
   anterior para poder pintar esa imagen.

   Las claves del mp4 están en 0 · 8,292 · 16,542 · 24,792 · 33,0833 · 41,292.
   La del quinto clip quedó un fotograma tarde al montar el archivo —33,0833 en
   vez de 33,042—, así que el salto a 33,062 caía justo por delante de ella y
   obligaba a decodificar 8,23 s en lugar de 0,02. Esa era la demora al pasar
   de Pintura a Pulido, y la única de las cinco.

   El valor va con holgura por DELANTE de la clave, no pegado a ella: 33,083
   parece razonable y no sirve, porque la clave está en 33,08333 y se queda
   tres décimas de milisegundo corto. Medido con ffmpeg sobre el archivo:
   33,062 → 175 ms · 33,083 → 173 ms · 33,084 → 68 ms · 33,09 → 65 ms, que es
   lo mismo que cuestan los otros cuatro tramos. 33,09 sigue cayendo dentro
   del mismo fotograma, que dura hasta 33,125. */
const SALTO = [null, null, null, null, 33.09, null];
const CAPS = [
 { no:"Abarca Factoría", t:"Detalle y precisión\nen cada reparación",
   txt:"Cinco años devolviendo a los vehículos su aspecto original en San Juan de "+
       "Lurigancho. Usa las flechas para recorrer el proceso.", cta:true },
 { no:"01 / 05", t:"Qué reparamos",
   txt:"Capó, techo, puertas, aletas, tapa de maletero y parachoques. Toda la "+
       "carrocería exterior, pieza por pieza.",
   tar:[["Piezas de carrocería","8"],["Servicios","6"]] },
 { no:"02 / 05", t:"Planchado y enderezado",
   txt:"Reparación de abolladuras y corrección de estructura y chasis afectados por "+
       "golpes. Devolvemos la forma antes de tocar la pintura.",
   tar:[["Desde","S/ 100"],["Por choque","A evaluar"]] },
 { no:"03 / 05", t:"Pintura",
   txt:"Bajamos a fondo y aplicamos el acabado que elijas. Tres niveles, del color "+
       "plano al candy.",
   tar:[["Colores planos","S/ 200 – 400"],["Tricapa","S/ 350"],["Candy","S/ 450 – 600"]] },
 { no:"04 / 05", t:"Pulido y cerámico",
   txt:"Primero el pulido corrige el acabado y devuelve el brillo; encima, el "+
       "cerámico lo sella y lo protege durante años.",
   tar:[["Pulido básico","S/ 350"],["Pulido 3 pasos","S/ 700 – 1200"],
        ["Cerámico 1 año","S/ 400 – 700"],["Cerámico 9 años","S/ 3500"]] },
 { no:"05 / 05", t:"Pintado de aros",
   txt:"Desmontaje, decapado y pintado de los cuatro aros en el color y acabado "+
       "que elijas. El detalle que cambia el carro entero.",
   tar:[["Juego de 4","A evaluar"],["Acabados","Plano · metalizado"]] }
];
CAPS.forEach(function(c,i){
  c.t0 = T0[i]; c.fin = FIN[i];
  c.salto = SALTO[i] === null ? T0[i] + 0.02 : SALTO[i];
});

/* Un solo juego de precios, el de auto: el servicio manda la fila y el nivel de
   acabado la columna, que es como de verdad se comparan. */
const PRECIOS = {
 niveles:[
   {nom:"Básica",  pie:"Cuidado esencial para mantener el carro en buen estado."},
   {nom:"Media",   pie:"El equilibrio entre acabado y precio.", tag:"Más elegido"},
   {nom:"Premium", pie:"El acabado más fino, como recién salido de fábrica."}],
 filas:[
   {svc:"Pintura",  celdas:[[["Colores planos","S/ 200 – 400"]],
                            [["Tricapa · colores especiales","S/ 350"]],
                            [["Candy","S/ 450 – 600"]]]},
   {svc:"Pulido",   celdas:[[["Un paso","S/ 350"]],
                            [["Tres pasos","S/ 700"]],
                            [["Tres pasos","S/ 900 – 1200"]]]},
   {svc:"Cerámico", celdas:[[["Dura 1 año","S/ 400 – 700"]],
                            [["Dura 3 años","S/ 600 – 800"]],
                            [["Dura 5 años","S/ 1200"],["Dura 7 años","S/ 2500"],
                             ["Dura 9 años","S/ 3500"]]]}]
};

const $  = s => document.querySelector(s);
const $$ = s => Array.prototype.slice.call(document.querySelectorAll(s));
const clamp = (v,a,b) => v<a?a:(v>b?b:v);

/* ── Precios ── */
const contPlanes = $("#planes"), noteEl = $("#precio-nota");
const WA = "https://wa.me/51934965098";
let nivel = 1;                       // la del medio es la más elegida

function pintarPrecios(){
  const d = PRECIOS;
  nivel = clamp(nivel, 0, d.niveles.length - 1);

  contPlanes.innerHTML = d.niveles.map(function(n,i){
    const filas = d.filas.map(function(f){
      const pares = f.celdas[i];
      const val = pares.map(function(p,k){
        return k === 0 ? '<span class="tnum">'+p[1]+'</span>'
                       : '<small>'+p[0]+' · '+p[1]+'</small>';
      }).join("");
      return '<div class="row"><span class="k">'+f.svc+
             '<small>'+pares[0][0]+'</small></span>'+
             '<span class="v">'+val+'</span></div>';
    }).join("");
    const texto = "Hola, quiero un presupuesto de calidad " + n.nom + " para mi auto.";
    return '<div class="plan" role="button" tabindex="0" data-n="'+i+'" '+
             'aria-selected="'+(i===nivel)+'">'+
      '<div class="plan-cab"><h3>'+n.nom+'</h3>'+
        (n.tag ? '<span class="marca-tag">'+n.tag+'</span>' : '')+'</div>'+
      '<p class="desc">'+n.pie+'</p>'+ filas +
      '<div class="pedir"><a class="btn" href="'+WA+'?text='+encodeURIComponent(texto)+'">'+
        'Pedir este acabado</a></div></div>';
  }).join("");

  const planes = $$("#planes .plan");
  const elige = function(i){
    nivel = i;
    planes.forEach(function(el,k){ el.setAttribute("aria-selected", String(k===i)); });
  };
  planes.forEach(function(el,i){
    el.addEventListener("click", function(e){
      if (e.target.closest("a")) return;      // el botón de WhatsApp hace lo suyo
      elige(i);
    });
    el.addEventListener("keydown", function(e){
      if (e.key === "Enter" || e.key === " "){ e.preventDefault(); elige(i); }
    });
  });
  noteEl.textContent = "Precios referenciales por vehículo completo. Los daños por choque se presupuestan aparte.";
}
pintarPrecios();

/* ── Escenario ── */
/* El escenario ocupa la pantalla menos la cabecera, y la cabecera cambia de
   alto según el ancho: se mide en vez de darla por supuesta. */
function mideCabecera(){
  const h = $("header").offsetHeight;
  if (h) document.documentElement.style.setProperty("--cab", h + "px");
}
mideCabecera();
addEventListener("resize", mideCabecera, {passive:true});

const v = $("#v"), peli = $("#proceso"), marcador = $("#marcador"), pista = $("#pista");
const avance = $("#avance");
const capNo = $("#cap-no"), capTit = $("#cap-tit"), capTxt = $("#cap-txt"), capTar = $("#cap-tar");
CAPS.forEach(function(c,i){
  marcador.insertAdjacentHTML("beforeend",
    '<button type="button" aria-label="Ir a '+c.t.split("\n").join(" ")+'"></button>');
});
const ticks = $$("#marcador button");
ticks.forEach(function(t,i){ t.addEventListener("click", function(){ irA(i); }); });
const atras = $("#atras"), adelante = $("#adelante");

/* Las flechas van al centro del video, no al centro del escenario: en un
   celular el video ocupa la franja de arriba y el centro cae sobre el texto. */
function ejeFlechas(){
  const rv = v.getBoundingClientRect(), rs = peli.getBoundingClientRect();
  if (rv.height) document.documentElement.style.setProperty(
    "--eje", ((rv.top - rs.top) + rv.height/2).toFixed(0) + "px");
}
addEventListener("resize", ejeFlechas, {passive:true});

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let cap = -1, listo = false, bloqueado = false;

function tarjeta(i){
  const c = CAPS[i];
  capNo.textContent = c.no;
  /* Cada renglón va en su propia ventana, para que el título suba desde
     detrás de su línea al cambiar de trabajo. */
  capTit.innerHTML = c.t.split("\n").map(function(l,k){
    return '<span class="l"><span style="--k:'+k+'">'+l+'</span></span>';
  }).join("");
  capTxt.textContent = c.txt;
  if (c.cta){
    capTar.className = "cta ani";
    capTar.innerHTML = '<a class="btn" href="https://wa.me/51934965098">Pide tu presupuesto</a>'+
                       '<a class="btn ghost" href="#precios">Ver precios</a>';
  } else {
    capTar.className = "tarifas ani";
    capTar.innerHTML = (c.tar||[]).map(x =>
      '<span class="tarifa">'+x[0]+'<b class="tnum">'+x[1]+'</b></span>').join("");
  }
  ticks.forEach((t,k) => { t.classList.toggle("on", k===i); t.style.setProperty("--p", 0); });
  atras.disabled    = i === 0;
  adelante.disabled = i === CAPS.length - 1;
}

/* Cambiar el texto del escenario: lo que hay se va en 160 ms y lo nuevo
   entra escalonado. La primera vez entra sin salida previa. */
const panelIn = $(".panel-in"), marcoEl = $(".marco");
let tCambio = null;
function entra(){
  panelIn.classList.add("entra");
  void panelIn.offsetWidth;            // fija el punto de partida antes de soltarlo
  panelIn.classList.remove("entra");
}
function cambiaTarjeta(i, primera){
  clearTimeout(tCambio);
  if (primera){ panelIn.classList.remove("sale"); tarjeta(i); entra(); return; }
  panelIn.classList.add("sale");
  tCambio = setTimeout(function(){
    panelIn.classList.remove("sale");
    tarjeta(i);
    entra();
  }, 170);
}

/* Entrar en un tramo: saltar a su inicio y dejarlo correr.
   El salto queda tapado por un fundido de 130 ms: se oscurece, salta, y en
   cuanto el navegador tiene el fotograma nuevo se aclara y arranca. */
let tCorte = null, nCorte = 0;
function irA(i){
  if (i === cap) return;
  const primera = cap < 0;
  cap = i;
  cambiaTarjeta(i, primera);
  if (!listo) return;
  if (primera){ salta(i); return; }
  v.pause();
  marcoEl.classList.add("corte");
  const n = ++nCorte;
  clearTimeout(tCorte);
  tCorte = setTimeout(function(){ if (n === nCorte) salta(i); }, 130);
}
function salta(i){
  let hecho = false;
  const aclara = function(){
    if (hecho) return; hecho = true;
    v.removeEventListener("seeked", aclara);
    marcoEl.classList.remove("corte");
  };
  v.addEventListener("seeked", aclara);
  setTimeout(aclara, 450);               // si `seeked` no llega, no se queda a oscuras
  try { v.currentTime = CAPS[i].salto; } catch(e){}
  const intento = v.play();
  if (intento && intento.catch) intento.catch(function(){
    /* El navegador no deja reproducir todavía: al menos se muestra el
       final del tramo para que no quede un fotograma muerto. */
    bloqueado = true;
    try { v.currentTime = CAPS[i].fin; } catch(e){}
    pista.textContent = "Toca para reproducir";
    pista.style.opacity = 1;
  });
}

/* Detenerse justo al acabar la acción.
   `timeupdate` sólo dispara cada ~250 ms: a 24 fps eso son hasta 6 fotogramas
   de margen, y el video alcanzaba a mostrar el arranque del tramo siguiente
   antes de que diera tiempo a pausarlo. Ese era el salto. Con un bucle de
   animación se comprueba cada ~16 ms, muy por debajo de un fotograma. */
let vigilando = false;
function vigilar(){
  if (!vigilando) return;
  const c = CAPS[cap];
  if (c){
    const dentro = clamp((v.currentTime - c.t0)/(c.fin - c.t0), 0, 1);
    avance.style.width = (dentro*100).toFixed(1) + "%";
    if (ticks[cap]) ticks[cap].style.setProperty("--p", dentro.toFixed(3));
    if (v.currentTime >= c.fin){
      v.pause();
      try { v.currentTime = c.fin; } catch(e){}
      avance.style.width = "100%";
      if (ticks[cap]) ticks[cap].style.setProperty("--p", 1);
      /* Al acabar el tramo no hace falta decir nada: la flecha derecha
         queda encendida y es la que lleva al siguiente trabajo. */
      pista.style.opacity = 0;
      vigilando = false;
      return;
    }
  }
  requestAnimationFrame(vigilar);
}
v.addEventListener("play", function(){
  pista.style.opacity = 0;
  if (!vigilando){ vigilando = true; requestAnimationFrame(vigilar); }
});
v.addEventListener("pause", function(){ vigilando = false; });

function aEstatico(aviso){
  document.documentElement.classList.add("estatico");
  $("#capitulos").innerHTML =
    (aviso ? '<p class="aviso-est">'+aviso+'</p>' : '') +
    CAPS.map(c =>
      '<div class="cap-est"><p class="chapno">'+c.no+'</p>'+
      '<h2>'+c.t.split("\n").join(" ")+'</h2><p class="lead">'+c.txt+'</p>'+
      '<div class="tarifas">'+(c.tar||[]).map(x =>
        '<span class="tarifa">'+x[0]+'<b class="tnum">'+x[1]+'</b></span>').join("")+
      '</div></div>').join("");
}

function metadatos(){
  listo = (v.duration || 0) > 0;
  ejeFlechas();
  /* Con la pantalla de entrada delante, el escenario espera a que termine:
     así su primer tramo se ve desde el principio y no a medias por detrás. */
  if (listo) (window.abarcaIntro || Promise.resolve()).then(function(){ if (cap < 0) irA(0); });
}
v.addEventListener("loadedmetadata", metadatos);
/* Con el video incrustado los metadatos pueden estar listos ANTES de que
   corra este script: el evento no llegaría nunca. Se comprueba a mano. */
if (v.readyState >= 1) metadatos();
/* Que no haya video es lo único que deja la página sin nada que enseñar, y
   cuesta caro equivocarse: si se declara roto uno que iba a cargar, el
   visitante ve un aviso de error sobre un video que funciona.

   `networkState` no sirve para decidirlo. NETWORK_NO_SOURCE no significa
   "no hay video": es también el estado por el que pasa el navegador
   mientras todavía está eligiendo entre los <source>. Mirarlo daba por
   rotos videos que cargaban perfectamente.

   Lo único que no admite doble lectura es esto: si el navegador declara un
   error, es definitivo; y si al cabo de un rato largo no llegaron ni los
   metadatos ni un solo byte, no hay nada que enseñar. Mientras sigan
   llegando bytes es una conexión lenta, no un fallo, y se espera más. */
let dicho = false;
function aFallo(txt){
  if (dicho || listo) return;
  dicho = true;
  aEstatico(txt);
}
v.addEventListener("error", function(){
  if (v.error) aFallo("El video no pudo cargarse (error " + v.error.code + ").");
});
let bytes = false;
v.addEventListener("progress", function(){ bytes = true; });
(function espera(vuelta){
  setTimeout(function(){
    if (listo || dicho) return;
    if (bytes && vuelta < 4){ bytes = false; espera(vuelta + 1); return; }
    aFallo("El video no pudo cargarse.");
  }, 10000);
})(1);

if (cap < 0) tarjeta(0);
ejeFlechas();
/* Con movimiento reducido el video sigue reproduciéndose —es el contenido de
   la página, no un adorno— pero se dejan a la vista los mandos del navegador
   para que pararlo sea inmediato. */
/* Sin mandos del navegador encima, tampoco con «reducir movimiento»: el
   video no tiene sonido y se detiene solo al final de cada tramo. */

/* Si el navegador bloqueó la reproducción, el primer gesto la libera. */
function desbloquear(){
  if (!bloqueado || !listo) return;
  bloqueado = false;
  try { v.currentTime = CAPS[cap].salto; } catch(e){}
  v.play().catch(function(){});
}
addEventListener("pointerdown", desbloquear, {passive:true});
addEventListener("keydown", desbloquear);

/* ── Pasar de un trabajo a otro ── */
function mover(paso){
  const d = clamp(cap + paso, 0, CAPS.length - 1);
  if (d !== cap) irA(d);
}
atras.addEventListener("click",    function(){ mover(-1); });
adelante.addEventListener("click", function(){ mover(+1); });

/* Con el dedo: sólo cuenta el gesto claramente horizontal, para no robarle
   el desplazamiento vertical a la página. */
let x0 = null, y0 = null, arrastre = false;
peli.addEventListener("touchstart", function(e){
  if (e.touches.length !== 1) { x0 = null; return; }
  x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; arrastre = false;
}, {passive:true});
peli.addEventListener("touchmove", function(e){
  if (x0 === null || arrastre) return;
  const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4){
    arrastre = true;
    mover(dx < 0 ? +1 : -1);   // se arrastra hacia la izquierda: viene el siguiente
  }
}, {passive:true});
peli.addEventListener("touchend", function(){ x0 = null; }, {passive:true});

/* Con el teclado, mientras el escenario esté a la vista. */
addEventListener("keydown", function(e){
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const t = e.target;
  if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
  const r = peli.getBoundingClientRect();
  if (r.bottom < 120 || r.top > innerHeight - 120) return;
  mover(e.key === "ArrowRight" ? +1 : -1);
});

/* La barra de arriba mide la página entera, no el escenario. */
let pendiente = false;
function marco(){
  pendiente = false;
  const h = document.documentElement.scrollHeight - innerHeight;
  $("#progress").style.width = (h>0 ? (scrollY/h)*100 : 0) + "%";
}
addEventListener("scroll", function(){
  if(!pendiente){ pendiente = true; requestAnimationFrame(marco); }
}, {passive:true});
addEventListener("resize", marco, {passive:true});
marco();

/* ── Cifras ── */
/* Los números suben al llegar a ellos. Nunca se quedan en cero: si el
   navegador no trae IntersectionObserver, o el bloque ya quedó arriba, o el
   aviso no llega, se escribe el valor final igual. */
$$("[data-cuenta]").forEach(function(el){
  const fin = +el.dataset.cuenta;
  const pon = function(){ el.textContent = fin; };
  if (!("IntersectionObserver" in window)){ pon(); return; }
  if (el.getBoundingClientRect().top < innerHeight){ pon(); return; }
  el.textContent = "0";
  let hecho = false;
  const sube = function(){
    if (hecho) return; hecho = true;
    const t0 = performance.now();
    (function paso(t){
      const k = Math.min((t - t0)/700, 1);
      el.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(paso); else pon();
    })(t0);
  };
  const ob = new IntersectionObserver(function(es){
    if (es[0].isIntersecting){ ob.disconnect(); sube(); }
  }, {threshold:.6});
  ob.observe(el);
  setTimeout(function(){ if (!hecho){ ob.disconnect(); pon(); } }, 8000);
});

/* Fichas: pasar por encima cuenta el detalle; tocar lo fija. Al salir vuelve
   a lo fijado, o a la frase de siempre si no se ha fijado nada. */
$$("[data-fichas]").forEach(function(cont){
  const det = $(cont.dataset.fichas);
  if (!det) return;
  const base = det.dataset.base;
  const botones = Array.prototype.slice.call(cont.querySelectorAll("button"));
  let fijo = null;
  const muestra = function(b){ det.innerHTML = b ? b.dataset.det : base; };
  botones.forEach(function(b){
    b.addEventListener("mouseenter", function(){ muestra(b); });
    b.addEventListener("focus",      function(){ muestra(b); });
    b.addEventListener("click", function(){
      fijo = (fijo === b) ? null : b;
      botones.forEach(function(o){ o.setAttribute("aria-pressed", String(o === fijo)); });
      muestra(fijo);
    });
  });
  cont.addEventListener("mouseleave", function(){ muestra(fijo); });
  cont.addEventListener("focusout", function(e){
    if (!cont.contains(e.relatedTarget)) muestra(fijo);
  });
});

/* ── Comparador antes/después ── */
$$("[data-ba]").forEach(function(ba){
  const set = function(pct){
    const q = clamp(pct,0,100);
    ba.style.setProperty("--pos", q+"%");
    ba.setAttribute("aria-valuenow", Math.round(q));
  };
  const desde = function(e){
    const r = ba.getBoundingClientRect();
    set(((e.clientX - r.left)/r.width)*100);
  };
  let drag = false, tocado = false;
  ba.addEventListener("pointerdown", function(e){ tocado=true; drag=true; ba.setPointerCapture(e.pointerId); desde(e); });
  ba.addEventListener("pointermove", function(e){ if(drag) desde(e); });
  ba.addEventListener("pointerup",   function(){ drag=false; });
  ba.addEventListener("pointercancel",function(){ drag=false; });
  ba.addEventListener("keydown", function(e){
    tocado = true;
    const n = parseFloat(ba.getAttribute("aria-valuenow"))||50;
    if (e.key==="ArrowLeft"){ set(n-4); e.preventDefault(); }
    if (e.key==="ArrowRight"){ set(n+4); e.preventDefault(); }
  });

  /* La primera vez que se ve, el control se mueve solo un poco a cada lado
     y vuelve al centro: así se entiende que se puede arrastrar sin tener
     que leerlo. Si la persona lo toca antes, se calla. */
  if (!("IntersectionObserver" in window)) return;
  const muestra = function(){
    const t0 = performance.now(), D = 1700;
    const curva = function(k){ return k<.5 ? 4*k*k*k : 1 - Math.pow(-2*k+2,3)/2; };
    /* [momento, posición]: del centro a la izquierda, a la derecha y de vuelta. */
    const P = [[0,50],[.3,30],[.75,70],[1,50]];
    (function paso(t){
      if (tocado) return;
      const k = Math.min((t - t0)/D, 1);
      let j = 0;
      while (j < P.length - 2 && k > P[j+1][0]) j++;
      const [k0,p0] = P[j], [k1,p1] = P[j+1];
      set(p0 + (p1 - p0)*curva((k - k0)/(k1 - k0)));
      if (k < 1) requestAnimationFrame(paso); else set(50);
    })(t0);
  };
  const ob = new IntersectionObserver(function(es){
    if (es[0].isIntersecting){ ob.disconnect(); setTimeout(muestra, Math.max(350, 1250 - (performance.now() - (ba._pasada || -1e9)))); }
  }, {threshold:.7});
  ob.observe(ba);
});

/* ── Aparición al bajar ──
   Sólo se esconde lo que todavía no se ve al cargar, y sólo si el navegador
   puede avisar cuándo llega: si no, todo se queda visible desde el principio.
   Al terminar se quitan las clases, para que cada bloque recupere sus propias
   transiciones (las tarjetas de precios, los enlaces). */
(function(){
  if (!("IntersectionObserver" in window)) return;
  const grupos = $$(".cifras, main section");
  const sel = ".rule, .two > *, section > .eyebrow, .pasos > li, .plan, .note, " +
              ".lead-service, .svc-row, .trabajo-par > .trabajo, .ba-hint, .cline, .cifra-lead, .cifra-bloque";
  const ob = new IntersectionObserver(function(es){
    es.forEach(function(e){
      if (!e.isIntersecting) return;
      const el = e.target;
      ob.unobserve(el);
      el.classList.add("visto");
      const fin = 800 + (parseFloat(el.style.getPropertyValue("--i"))||0)*80;
      setTimeout(function(){ el.classList.remove("rev","visto"); el.style.removeProperty("--i"); }, fin);
    });
  }, {rootMargin:"0px 0px 12% 0px"});
  grupos.forEach(function(g){
    let n = 0;
    g.querySelectorAll(sel).forEach(function(el){
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.style.setProperty("--i", Math.min(n++, 4));
      el.classList.add("rev");
      ob.observe(el);
    });
  });
  addEventListener("beforeprint", function(){
    $$(".rev").forEach(function(el){ el.classList.remove("rev"); });
  });
})();

/* ── Animaciones traídas de la Cevichería Merlín ──
   Allí las movía GSAP; aquí son unas líneas propias para no cargar una
   librería entera. Con «reducir movimiento» se arman igual —en Windows esa
   señal la da un ajuste de rendimiento, no siempre una necesidad— salvo lo
   que va pegado al scroll: el acercamiento de las fotos y la aceleración de
   la cinta, que es lo que marea. */
(function(){
  const io = "IntersectionObserver" in window;
  const abajo = function(el){ return el.getBoundingClientRect().top > innerHeight * .9; };

  /* 1. Títulos de sección letra por letra. El lector de pantalla sigue
     leyendo la frase entera: las letras sueltas van ocultas para él. */
  if (io) $$("section .two h2").forEach(function(h){
    if (!abajo(h)) return;
    const texto = h.textContent.replace(/\s+/g, " ").trim();
    let c = 0;
    const html = h.innerHTML.split(/<br\s*\/?>/i).map(function(linea){
      return linea.trim().split(/\s+/).map(function(pal){
        return '<span class="w">' + Array.from(pal).map(function(ch){
          return '<span class="ch" style="--c:' + (c++) + '">' + ch + '</span>';
        }).join("") + '</span>';
      }).join(" ");
    }).join("<br>");
    h.innerHTML = '<span aria-hidden="true">' + html + '</span>';
    h.setAttribute("aria-label", texto);
    h.classList.add("parte");
    const ob = new IntersectionObserver(function(es){
      if (es[0].isIntersecting){ ob.disconnect(); h.classList.add("visto"); }
    }, {rootMargin:"0px 0px -10% 0px"});
    ob.observe(h);
  });

  /* 2. Cabecera: se aparta al bajar y vuelve al subir. Pasada la portada y
     con un margen de 8 px, para que un temblor del dedo no la haga parpadear. */
  const cab = $("header");
  let yAnt = scrollY;
  const mueveCab = function(){
    const y = scrollY, d = y - yAnt;
    if (Math.abs(d) < 8) return;
    cab.classList.toggle("fuera", d > 0 && y > innerHeight * .6);
    yAnt = y;
  };
  /* Si se llega a la cabecera con el teclado, se queda a la vista. */
  cab.addEventListener("focusin", function(){ cab.classList.toggle("fuera", false); });

  /* 3. Fotos de los trabajos: llegan un poco más cerca y se asientan
     cuando el trabajo queda a media pantalla. */
  const fotos = $$("[data-ba]");
  const asienta = function(){
    if (reduce) return;
    fotos.forEach(function(ba){
      const r = ba.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const k = clamp((innerHeight - r.top) / (innerHeight * .75), 0, 1);  // 0 al asomar, 1 a media pantalla
      const e = 1 - Math.pow(1 - k, 2);
      const esc = 1 + .12 * (1 - e);
      ba.style.setProperty("--s", esc.toFixed(4));
      ba.style.setProperty("--py", (((esc - 1) / 2) * 70).toFixed(2) + "%");
    });
  };

  /* 4. Y antes de eso se destapan como una pasada de soplete. */
  if (io) fotos.forEach(function(ba){
    if (!abajo(ba)) return;
    ba.classList.add("tapa");
    const ob = new IntersectionObserver(function(es){
      if (!es[0].isIntersecting) return;
      ob.disconnect();
      ba._pasada = performance.now();
      ba.classList.add("pasada");
      setTimeout(function(){ ba.classList.toggle("tapa", false); ba.classList.toggle("pasada", false); }, 1400);
    }, {threshold:.25});
    ob.observe(ba);
  });

  /* 5. La frase de los años se enciende palabra por palabra al leerla. */
  const frase = $(".cifra-txt");
  let pals = [];
  if (frase){
    frase.innerHTML = frase.textContent.trim().split(/\s+/).map(function(w){
      return '<span class="pal">' + w + '</span>';
    }).join(" ");
    frase.classList.add("enciende");
    pals = Array.prototype.slice.call(frase.querySelectorAll(".pal"));
  }
  const enciende = function(){
    if (!pals.length) return;
    const r = frase.getBoundingClientRect();
    /* De cuando asoma por el 90 % de la pantalla a cuando llega al 55 %. */
    const k = clamp((innerHeight * .9 - r.top) / (innerHeight * .35), 0, 1);
    const n = pals.length;
    pals.forEach(function(p, i){
      const o = clamp(k * (n + 2) - i, 0, 1);
      p.style.setProperty("--o", (.14 + .86 * o).toFixed(3));
    });
  };

  /* 6. Cinta: corre sola a paso tranquilo y se acelera con la velocidad del
     scroll, en el sentido en que se mueve la página. Sólo trabaja mientras
     se ve. */
  const cinta = $(".cinta"), pista = $(".cinta-track");
  let ancho = 0, x = 0, vel = 1, sentido = 1, viva = false, tAnt = 0, ultimaY = scrollY;
  if (pista){
    const base = Array.prototype.slice.call(pista.children, 0, pista.children.length / 2);
    const mide = function(){
      ancho = base.reduce(function(a, el){ return a + el.getBoundingClientRect().width; }, 0);
      /* Copias suficientes para que nunca se vea el final, ni en pantalla ancha. */
      while (pista.scrollWidth < ancho + innerWidth * 1.2)
        base.forEach(function(el){ pista.appendChild(el.cloneNode(true)); });
    };
    mide();
    addEventListener("resize", mide, {passive:true});
    const corre = function(t){
      if (!viva) return;
      const dt = Math.min((t - tAnt) / 1000, .05); tAnt = t;
      vel += (1 - vel) * Math.min(dt * 2.5, 1);               // vuelve sola a su paso
      x -= sentido * vel * 46 * dt;                            // 46 px por segundo
      if (x <= -ancho) x += ancho;
      if (x > 0) x -= ancho;
      pista.style.transform = "translate3d(" + x.toFixed(2) + "px,0,0)";
      requestAnimationFrame(corre);
    };
    if (io) new IntersectionObserver(function(es){
      viva = es[0].isIntersecting;
      if (viva){ tAnt = performance.now(); requestAnimationFrame(corre); }
    }).observe(cinta);
    addEventListener("scroll", function(){
      const d = scrollY - ultimaY; ultimaY = scrollY;
      if (!d) return;
      if (reduce) return;                                      // a paso fijo
      sentido = d > 0 ? 1 : -1;
      vel = Math.min(Math.max(vel, 1 + Math.abs(d) / 6), 7);
    }, {passive:true});
  }

  /* Un solo bucle para todo lo que depende del scroll. */
  let pend = false;
  const cuadro = function(){ pend = false; mueveCab(); asienta(); enciende(); };
  addEventListener("scroll", function(){ if (!pend){ pend = true; requestAnimationFrame(cuadro); } }, {passive:true});
  addEventListener("resize", cuadro, {passive:true});
  cuadro();
})();
})();
</script>
