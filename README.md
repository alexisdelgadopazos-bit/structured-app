# Sendero

App social de senderismo para iOS y Android: registra tus rutas con GPS (o importa un GPX), publícalas y sigue a otros senderistas.

Stack: **Expo (React Native) + Expo Router + Supabase** (autenticación, PostgreSQL con RLS, tiempo real próximamente) y **react-native-maps** para el trazado.

## Puesta en marcha

1. Instala dependencias:
   ```bash
   npm install
   ```
2. Crea un proyecto en [Supabase](https://supabase.com) y ejecuta el esquema en el SQL Editor con el contenido de `supabase/migrations/0001_init.sql`.
3. En Supabase, en *Authentication > Providers > Email*, decide si quieres confirmación por email.
4. Copia `.env.example` a `.env` y rellena `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` (en *Project Settings > API*).
5. Arranca el proyecto:
   ```bash
   npx expo start
   ```

> `react-native-maps` y los permisos de ubicación requieren un **development build** (`npx expo run:ios` / `npx expo run:android`, o `eas build --profile development`). Expo Go no sirve para esta parte.

## Estructura

```
src/
  app/                 # Pantallas (Expo Router)
    _layout.tsx        # Raíz: control de sesión
    login.tsx          # Entrar / registrarse
    (tabs)/            # Feed, Grabar, Mi perfil
    route/[id].tsx     # Detalle de ruta con mapa
    user/[id].tsx      # Perfil público y seguir
  components/          # Componentes reutilizables
  context/             # Sesión de usuario
  lib/                 # Cliente Supabase, geo, GPX, tipos
supabase/migrations/   # Esquema, triggers y políticas RLS
```

## Próximos pasos

- Planificación de rutas y quedadas.
- Fotos en las rutas (Supabase Storage).
- Me gusta, comentarios y reportes de contenido.
- Mapas offline.
