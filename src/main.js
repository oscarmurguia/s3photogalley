import "./style.css";

import {
  S3Client,
  ListObjectsV2Command,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";

import {
  fromCognitoIdentityPool
} from "@aws-sdk/credential-providers";

import {
  getSignedUrl
} from "@aws-sdk/s3-request-presigner";


// ========================================
// CONFIGURACIÓN
// ========================================

const REGION = "us-east-1";

const BUCKET_NAME =
  "s3-univalle-fotos-985882743608-us-east-1-an";

const IDENTITY_POOL_ID =
  "us-east-1:ef9e7a46-ee59-4995-8fbb-b4843bc0bff5";

const PHOTO_PREFIX = "fotos/";


// ========================================
// CLIENTE S3
// ========================================

const s3 = new S3Client({
  region: REGION,

  credentials: fromCognitoIdentityPool({
    identityPoolId: IDENTITY_POOL_ID,

    clientConfig: {
      region: REGION
    }
  })
});


// ========================================
// ELEMENTOS HTML
// ========================================

const photoInput =
  document.getElementById("photoInput");

const uploadButton =
  document.getElementById("uploadButton");

const refreshButton =
  document.getElementById("refreshButton");

const gallery =
  document.getElementById("gallery");

const status =
  document.getElementById("status");


// ========================================
// LISTAR FOTOS
// ========================================

async function loadPhotos() {

  gallery.innerHTML = `
    <div class="empty">
      Consultando objetos en Amazon S3... ☁️
    </div>
  `;

  try {

    const command =
      new ListObjectsV2Command({
        Bucket: BUCKET_NAME,
        Prefix: PHOTO_PREFIX
      });


    const response =
      await s3.send(command);


    const objects =
      (response.Contents || [])
        .filter(
          object =>
            object.Key !== PHOTO_PREFIX
        );


    if (objects.length === 0) {

      gallery.innerHTML = `
        <div class="empty">
          📭 No existen fotografías todavía.
        </div>
      `;

      return;
    }


    gallery.innerHTML = "";


    objects.sort(
      (a, b) =>
        new Date(b.LastModified) -
        new Date(a.LastModified)
    );


    for (const object of objects) {

      await createPhotoCard(object);

    }

  }
  catch (error) {

    console.error(
      "Error consultando S3:",
      error
    );

    gallery.innerHTML = `
      <div class="empty">
        ❌ No fue posible consultar S3.
        <br><br>
        ${error.message}
      </div>
    `;

  }

}


// ========================================
// CREAR TARJETA DE FOTO
// ========================================

async function createPhotoCard(object) {

  try {

    const getCommand =
      new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: object.Key
      });


    const imageUrl =
      await getSignedUrl(
        s3,
        getCommand,
        {
          expiresIn: 600
        }
      );


    const fileName =
      object.Key.replace(
        PHOTO_PREFIX,
        ""
      );


    const card =
      document.createElement(
        "article"
      );


    card.className =
      "photo-card";


    const image =
      document.createElement(
        "img"
      );


    image.src =
      imageUrl;

    image.alt =
      fileName;

    image.loading =
      "lazy";


    const info =
      document.createElement(
        "div"
      );


    info.className =
      "photo-info";


    const name =
      document.createElement(
        "div"
      );


    name.className =
      "photo-name";

    name.textContent =
      fileName;


    const date =
      document.createElement(
        "div"
      );


    date.className =
      "photo-date";

    date.textContent =
      new Date(
        object.LastModified
      ).toLocaleString();


    info.appendChild(name);

    info.appendChild(date);

    card.appendChild(image);

    card.appendChild(info);

    gallery.appendChild(card);

  }
  catch (error) {

    console.error(
      "Error creando tarjeta:",
      object.Key,
      error
    );

  }

}


// ========================================
// SUBIR FOTO
// ========================================

async function uploadPhoto() {

  const file =
    photoInput.files[0];


  if (!file) {

    showStatus(
      "⚠️ Primero selecciona una fotografía.",
      "error"
    );

    return;

  }


  if (
    !file.type.startsWith("image/")
  ) {

    showStatus(
      "⚠️ El archivo debe ser una imagen.",
      "error"
    );

    return;

  }


  try {

    uploadButton.disabled =
      true;


    showStatus(
      "☁️ Subiendo objeto a Amazon S3..."
    );


    // Limpiar nombre del archivo
    const safeName =
      file.name.replace(
        /[^a-zA-Z0-9._-]/g,
        "_"
      );


    // Generar una key única
    const key =
      `${PHOTO_PREFIX}${Date.now()}-${safeName}`;


    // ========================================
    // CONVERTIR FILE A BYTES
    // ========================================

    const arrayBuffer =
      await file.arrayBuffer();


    const fileBytes =
      new Uint8Array(
        arrayBuffer
      );


    // ========================================
    // PUT OBJECT
    // ========================================

    const command =
      new PutObjectCommand({
        Bucket: BUCKET_NAME,

        Key: key,

        Body: fileBytes,

        ContentType: file.type
      });


    await s3.send(command);


    showStatus(
      `✅ Fotografía almacenada como ${key}`,
      "success"
    );


    photoInput.value =
      "";


    // Recargar galería
    await loadPhotos();

  }
  catch (error) {

    console.error(
      "Error subiendo archivo:",
      error
    );


    showStatus(
      `❌ Error: ${error.message}`,
      "error"
    );

  }
  finally {

    uploadButton.disabled =
      false;

  }

}


// ========================================
// MENSAJES
// ========================================

function showStatus(
  message,
  type = ""
) {

  status.textContent =
    message;


  status.className =
    type;

}


// ========================================
// EVENTOS
// ========================================

uploadButton.addEventListener(
  "click",
  uploadPhoto
);


refreshButton.addEventListener(
  "click",
  loadPhotos
);


// ========================================
// INICIO
// ========================================

loadPhotos();