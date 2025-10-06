# Plataforma Uptime 

Esta plataforma debe estar hecha en Nuxt 3 

Debe tener instalado nuxt-mongoose
Debe tener instalado nuxt-tailwind 


## Ruta primaria  (Tótem vista global)
Habrá una página de inicio que sera´
http://localhost:3000/
Esta página de inicio me mostrará un listado de todos los tótems 

## Rutas secundarias  (Tótem vista individualizada)
Debe capturar las rutas, tipo:

http://localhost:3000/( Object ID )

En dónde el Object Id es el Id de un tótem 

Y en la página de cada tótem debe mostrar una linea de tiempo limitada a 2 semanas

## Componentes

La página de vista global debe replicar la linea de tiempo vista en la vista del tótem individualizado, para eso se recomienda un componente que sea reutilizado,
se sugiere:
```
<lineaDeTiempo totemObjectId="" />
```
## Base de datos
la Base de datos se llama EZVerifAI, y su colección de los tótems se llama totems

## API 
Todas las APIs deben estar ejecutadas dentro del proyecto NUXT en su respectiva carpeta /server 

El excel original está en https://docs.google.com/spreadsheets/d/1jtVPOfWZAFXdv9_GFJY3MKXrh62_av0weFamL5T2_ZU/edit?gid=0#gid=0

Este excel original se está proyectando a través de este endpoint que convierte un Google Docs a API
https://sheetdb.io/api/v1/xx4571u8h06oj

Este endpoint me entregará un array de varios elementos, y las llaves de estos elementos son los siguientes 

```
    "Identificación: \nCliente"
    "Identificación: \nRecinto"
    "Identificación: \nReferencia técnica"
    "Administrador:\nPlataforma Uptime"
    "Adminsitrador: \nPlataforma ezverifai"
    "Adminsitrador: \nUsuario admintrador ezverifai"
    "Adminsitrador: \nClave administrador ezverifai"
    "Identificación: \nIP Tailscale "
    "Identificación:\nTipo de Dispositivo"
    "Identificación: \nID en la base de datos"
    "Identificación: Posición de izquierda a derecha vista usuario al ingresar",
    "Electrónica: \nRelay"
    "Electrónica: \nCantidad de Relays"
    "Electrónica: \nCantidad de pistolas QR"
    "Conectividad: \nTipo"
    "IMEI",
    "Conectividad:  \nNúmero de Teléfono"
    "Conectividad:\nCompañía Teléfono"
    "Conectividad:\n Tipo de Plan"
    "Conectividad:\nConsumo Dispositivo"
    "Misceláneo:\nDiscapacitado"
    "Misceláneo:\nComentario"
    "Lista negra:\nComportamiento si no estoy identificado"
    "Lista negra:\nToma acción si estoy en lista negra"
    "Mantención:\nFecha Última Mantención"
    "Mantención:\nNota ultima Mantenimiento"
    "Mantención:\nResponsable Mantención"
```

## Metas principales

1. La primera meta es que se conecte a la DB y en la página inicial (http://localhost:3000) me muestre el listado de tótems 
1. La segunda meta es crear una API que retorne las ultimas 100 horas de el estado de los dispositivos, será complicado porque hay dispositivos que no tienen ningún registro, y otros que tendrán registros parciales, que en este caso cuando no exista un ping en toda una hora , debe ser un "rojo", para esto se sugiere trabajar con Aggregations del tipo $group con un $sort de tiempo y $limit 
1. la tercera meta es consultar esa api dentro del componente lineaDeTiempo que estará ubicado en /components/lineaDeTiempo.vue  y hacer que se visualice 

## Conexion String
mongodb+srv://hugo:6fAap3EeL3N7BdMo@cluster0.ryjqh.mongodb.net/
mongodb+srv://sololectura:zhqgJjEte5XhNjZ2@cluster0.ryjqh.mongodb.net/



##
