# -*- coding: utf-8 -*-
"""Arma landing.html: base.html + app.js + video incrustado en data URI."""
import base64, os
def uri(f, mime):
    with open(f,"rb") as fh: return "data:%s;base64,%s"%(mime, base64.b64encode(fh.read()).decode())

html = open("base.html", encoding="utf-8").read()
app  = open("app.js",    encoding="utf-8").read()

fuentes = ('<source src="%s" type="video/webm">'
           '<source src="%s" type="video/mp4">') % (uri("g960.webm","video/webm"),
                                                    uri("g960.mp4","video/mp4"))
# El logo entra solo en cuanto exista el archivo: se busca logo.svg, .png,
# .webp o .jpg en esta carpeta. Si no está, la marca se queda en texto y la
# página no enseña una imagen rota.
TIPOS = {".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",
         ".jpg":"image/jpeg",".jpeg":"image/jpeg"}
logo = next((f for f in ("logo.svg","logo.png","logo.webp","logo.jpg","logo.jpeg")
             if os.path.exists(f)), None)
if logo:
    d = "__LOGO__"
    html = html.replace("<!--LOGO-->",
        '<img class="logo" src="%s" alt="Logo de Abarca Factoría">' % d)
    # Detrás del charset, nunca delante: el navegador sólo busca la
    # codificación en los primeros 1024 bytes, y antes del doctype el
    # documento entero cae en modo de compatibilidad antigua.
    html = html.replace('<meta name="viewport"', '<link rel="icon" href="%s">\n<meta name="viewport"' % d, 1)
    print("logo: %s, también como icono de pestaña" % logo)
else:
    print("logo: no hay archivo — la marca queda en texto")

# Marca de la plantilla → (archivo de origen, nombre con que se publica).
IMAGENES = (("__POSTER__","g960.jpg","portada.jpg"),
            ("__ANTES__","antes.jpg","antes.jpg"), ("__DESPUES__","despues.jpg","despues.jpg"),
            ("__CARRO_ANTES__","carro-antes.jpg","carro-antes.jpg"),
            ("__CARRO_DESPUES__","carro-despues.jpg","carro-despues.jpg"),
            ("__ARO_ANTES__","aro-antes.jpg","aro-antes.jpg"),
            ("__ARO_DESPUES__","aro-despues.jpg","aro-despues.jpg"))
plantilla = html.replace("<!--JS-->", app)
html = plantilla
if logo: html = html.replace("__LOGO__", uri(logo, TIPOS[os.path.splitext(logo)[1]]))
for marca, arch, _ in IMAGENES:
    html = html.replace(marca, uri(arch, "image/jpeg"))
html = html.replace("<!--FUENTES-->", fuentes)
# Pantalla de entrada: un video para pantallas altas y otro para anchas.
INTRO = (("__INTRO_PC__","intro-pc.mp4"), ("__INTRO_MOVIL__","intro-movil.mp4"))
for marca, arch in INTRO:
    html = html.replace(marca, uri(arch, "video/mp4"))
open("landing.html","w",encoding="utf-8").write(html)
print("landing.html  %.2f MB" % (os.path.getsize("landing.html")/1048576))

# ── paquete para subir a un hosting (Vercel, Hostinger, el que sea) ─────
# Igual que landing.html salvo en una cosa: el video va en archivos sueltos.
# Safari —iPhone, iPad y Mac— no reproduce video incrustado en un data URI,
# porque para arrancar necesita pedirlo por trozos y un data URI no lo
# permite.
# Las imágenes también van sueltas. Metidas dentro, el HTML pesaba 0,7 MB y
# en un celular con datos no se dibujaba nada hasta bajarlo entero; sueltas,
# la página llega en un suspiro, las fotos de la galería esperan a que el
# visitante llegue a ellas (loading="lazy") y el navegador las guarda entre
# visitas. Con Vercel publicando desde el repositorio ya no hay riesgo de
# olvidarse alguna al subir.
import shutil
os.makedirs("web", exist_ok=True)
web = plantilla.replace("<!--FUENTES-->",
    '<source src="proceso.mp4" type="video/mp4">'
    '<source src="proceso.webm" type="video/webm">')
for marca, arch, dest in IMAGENES:
    web = web.replace(marca, dest)
    shutil.copyfile(arch, "web/" + dest)
if logo:
    dest = "logo" + os.path.splitext(logo)[1]
    web = web.replace("__LOGO__", dest)
    shutil.copyfile(logo, "web/" + dest)
shutil.copyfile("compartir.jpg", "web/compartir.jpg")
for marca, arch in INTRO:
    web = web.replace(marca, arch)
    shutil.copyfile(arch, "web/" + arch)
open("web/index.html", "w", encoding="utf-8").write(web)
for orig, dest in (("g960.mp4","web/proceso.mp4"), ("g960.webm","web/proceso.webm")):
    shutil.copyfile(orig, dest)
print("web/  -> index.html %.2f MB  +  proceso.mp4 %.1f MB  +  proceso.webm %.1f MB"
      % (os.path.getsize("web/index.html")/1048576,
         os.path.getsize("web/proceso.mp4")/1048576,
         os.path.getsize("web/proceso.webm")/1048576))
