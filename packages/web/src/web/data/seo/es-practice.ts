import type { PracticePack } from "./types";

export const esPractice: PracticePack = {
  ui: {
    section: {
      title: "Calculadora de esfuerzos internos",
      shear: "Esfuerzo cortante V",
      moment: "Momento flector M",
      maxShear: "Cortante máximo:",
      maxMoment: "Momento máximo:",
      at: "en",
      hint: "Un momento positivo se dibuja hacia abajo, en el lado de la viga que está traccionado. Algunos cursos lo dibujan hacia arriba y la curva sale invertida. El cortante máximo se da sin signo; el signo se ve en la curva.",
    },
    inertia: {
      title: "Calculadora de secciones",
      shape: "Sección",
      shapes: { rect: "Rectángulo", circle: "Círculo", pipe: "Tubo redondo", triangle: "Triángulo", ibeam: "Perfil en I" },
      dimensions: { b: "Anchura", h: "Altura", d: "Diámetro (interior en un tubo)", D: "Diámetro exterior", B: "Anchura del ala", H: "Altura total", s: "Espesor del alma", t: "Espesor del ala" },
      area: "Área A:",
      i: "Momento de inercia I:",
      w: "Módulo resistente W:",
      invalid: "Revisa las medidas: todas deben ser mayores que 0, y las interiores menores que las exteriores.",
      hint: "Calculado respecto al eje horizontal que pasa por el centro de gravedad (línea discontinua). No se tienen en cuenta los redondeos del perfil en I, así que los valores de catálogo son algo mayores.",
    },
    exercise: { a: "Tu reacción A", b: "Tu reacción B", check: "Comprobar", right: "¡Correcto! Las dos reacciones están bien.", wrong: "Todavía no. Revisa primero los momentos respecto a A.", empty: "Escribe las dos reacciones como números.", solution: "Ver la solución" },
  },
  topics: {
    aufgaben: {
      title: "Reacciones de apoyo: 5 ejercicios resueltos | TRED",
      description: "Cinco ejercicios resueltos de reacciones de apoyo: carga puntual, distribuida, triangular y voladizo. Escribe tu resultado y compruébalo al momento.",
      h1: "Reacciones de apoyo: 5 ejercicios resueltos",
      lead: "Primero inténtalo, luego mira. Los ejercicios se complican poco a poco y cada uno trae la solución paso a paso.",
      sections: [
        {
          h2: "El método, siempre el mismo",
          blocks: [
            { steps: [
              "Sustituye una carga distribuida por su resultante y marca dónde actúa.",
              "Haz la suma de momentos respecto a A. Así solo queda B como incógnita.",
              "Saca A de la suma de fuerzas verticales.",
              "Comprueba el resultado con los momentos respecto a B.",
            ] },
            "Todas las cargas van hacia abajo y las reacciones se suponen hacia arriba. Aquí no hay fuerzas horizontales.",
          ],
        },
        {
          h2: "Para calentar",
          blocks: [
            { exercise: {
              id: "force",
              title: "Ejercicio 1: una carga puntual",
              given: "Una viga de 5 m se apoya en sus dos extremos. A 2 m del apoyo A actúa F = 10 kN.",
              lines: ["Momentos respecto a A:", "Fuerzas verticales:"],
              result: "A = 6 kN, B = 4 kN. La carga está más cerca de A, así que A soporta más.",
            } },
            { exercise: {
              id: "two",
              title: "Ejercicio 2: dos cargas puntuales",
              given: "La viga mide 4 m. F₁ = 4 kN actúa a 1 m a la derecha de A y F₂ = 8 kN a 3 m a la derecha de A.",
              lines: ["Momentos respecto a A, cada fuerza con su propio brazo:", "Fuerzas verticales:"],
              result: "A = 5 kN, B = 7 kN.",
            } },
          ],
        },
        {
          h2: "Con carga distribuida",
          blocks: [
            { exercise: {
              id: "mixed",
              title: "Ejercicio 3: carga distribuida y carga puntual",
              given: "Una carga q = 3 kN/m cubre los 6 m de la viga. Además, F = 6 kN actúa a 2 m a la derecha de A.",
              lines: ["Resultante de la carga distribuida, en el centro, a 3 m:", "Momentos respecto a A:", "Fuerzas verticales:"],
              result: "A = 13 kN, B = 11 kN. Juntas suman 24 kN, justo lo mismo que las cargas.",
            } },
            { exercise: {
              id: "triangle",
              title: "Ejercicio 4: carga triangular",
              given: "A lo largo de 6 m, la carga crece de forma uniforme desde 0 en A hasta 4 kN/m en B.",
              lines: ["Resultante, es decir, el área del triángulo:", "Actúa a dos tercios de la longitud, a 4 m a la derecha de A:", "Fuerzas verticales:"],
              result: "A = 4 kN, B = 8 kN. El apoyo del lado más cargado soporta el doble.",
            } },
          ],
        },
        {
          h2: "Cuando la viga sobresale",
          blocks: [
            { exercise: {
              id: "overhang",
              title: "Ejercicio 5: carga en el voladizo",
              given: "La viga mide 6 m. A está en el extremo izquierdo y B a 4 m a su derecha. En el extremo derecho, que está libre, actúa F = 6 kN.",
              lines: ["Momentos respecto a A:", "Fuerzas verticales:"],
              result: "A = −3 kN, B = 9 kN. El signo menos no es un error: la viga quiere levantarse por la izquierda y A tiene que sujetarla.",
            } },
            "Es como un trampolín. Cuando estás en la punta, los tornillos de atrás reciben un tirón hacia arriba.",
          ],
        },
        {
          h2: "Sigue con tus propios ejercicios",
          blocks: [
            "Sube a TRED la hoja de ejercicios de tu asignatura. En problemas de este tipo, un solver de estática hace los cálculos y TRED te pregunta por el siguiente paso antes de enseñártelo.",
          ],
        },
      ],
      faq: [
        { q: "¿Por qué se toman momentos respecto a un apoyo?", a: "Porque la fuerza de ese apoyo se queda sin brazo y desaparece. Queda una ecuación con una sola incógnita." },
        { q: "¿Qué hago con una fuerza inclinada?", a: "Descomponla en una parte horizontal F · cos α y una vertical F · sen α, si α se mide desde la horizontal. El apoyo fijo recibe la parte horizontal." },
        { q: "Me sale el signo contrario. ¿Y ahora?", a: "Apunta qué sentido de giro es positivo y repasa los términos uno a uno. Muchas veces solo hay un momento que gira al revés." },
      ],
    },
    schnittgroessen: {
      title: "Cortante y momento flector: calculadora | TRED",
      description: "Dibuja los diagramas de esfuerzo cortante y momento flector de una viga sobre dos apoyos: momento máximo, ejemplo resuelto y errores típicos.",
      h1: "Esfuerzo cortante y momento flector",
      lead: "¿En qué punto sufre más la viga? Escribe tus valores y mira cómo se dibujan las dos curvas.",
      sections: [
        {
          h2: "Calculadora para una viga sobre dos apoyos",
          blocks: [
            "Pon 0 en la carga que no tengas. Mueve la fuerza y observa cómo se mueve con ella el pico del diagrama de momentos.",
            { widget: "section" },
          ],
        },
        {
          h2: "Qué son los esfuerzos internos",
          blocks: [
            "Imagina que cortas la viga con una sierra en un punto. Para que el trozo izquierdo no se mueva, tendrías que sujetarlo por el corte. Lo que tu mano tiene que hacer ahí son los esfuerzos internos.",
            { list: [
              "El cortante V impide que las dos mitades se deslicen una contra otra.",
              "El momento flector M impide que la viga se doble en ese punto.",
              "El esfuerzo axial N tira o empuja a lo largo de la viga. Con cargas solo verticales vale cero.",
            ] },
          ],
        },
        {
          h2: "Ejemplo resuelto",
          blocks: [
            { example: {
              title: "Viga con una fuerza puntual",
              given: "Datos: l = 4 m, F = 6 kN, a = 1 m. Reacciones: A = 4,5 kN, B = 1,5 kN",
              lines: ["Corte a la izquierda de la fuerza:", "Momento justo debajo de la fuerza:", "Corte a la derecha de la fuerza:", "Comprobación en el apoyo B, donde el momento debe ser cero:"],
              tex: [
                String.raw`V=A=4{,}5\,\mathrm{kN}\qquad M(x)=4{,}5\,\mathrm{kN}\cdot x`,
                String.raw`M(1\,\mathrm{m})=4{,}5\,\mathrm{kNm}`,
                String.raw`V=A-F=-1{,}5\,\mathrm{kN}`,
                String.raw`4{,}5\,\mathrm{kN}\cdot 4\,\mathrm{m}-6\,\mathrm{kN}\cdot 3\,\mathrm{m}=0`,
              ],
              result: "El momento máximo es de 4,5 kNm, justo debajo de la fuerza.",
            } },
          ],
        },
        {
          h2: "Tres reglas para comprobar cualquier diagrama",
          blocks: [
            { tex: String.raw`\frac{\mathrm{d}M}{\mathrm{d}x}=V\qquad \frac{\mathrm{d}V}{\mathrm{d}x}=-q` },
            { list: [
              "Donde actúa una fuerza puntual, V salta exactamente ese valor y M forma un pico.",
              "Bajo una carga distribuida constante, V baja en línea recta y M es una parábola.",
              "Donde V pasa por cero, M tiene un máximo o un mínimo.",
            ] },
          ],
        },
        {
          h2: "Errores típicos",
          blocks: [
            { list: [
              "Las reacciones están mal. Entonces también lo están todos los esfuerzos, así que compruébalas primero.",
              "Se cuenta toda la carga distribuida, aunque el corte solo contiene una parte.",
              "El criterio de signos cambia entre un lado y otro del corte. Elige un lado y mantenlo.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "¿Por qué mi libro dibuja el momento al revés?", a: "Hay dos criterios. Unos libros dibujan el momento positivo hacia arriba y otros en el lado traccionado de la viga. Los valores son los mismos." },
        { q: "¿Qué esfuerzo necesito para la tensión de flexión?", a: "El momento flector. La tensión máxima, en el borde, es σ = M / W. El módulo resistente W solo depende de la sección." },
        { q: "¿Sirve para una viga empotrada?", a: "No, solo calcula la viga sobre dos apoyos. Para otros sistemas puedes subir tu ejercicio a TRED." },
        { q: "¿Puedo dimensionar una pieza real con ella?", a: "No. Es para aprender. Una pieza real debe comprobarla un profesional según las normas vigentes." },
      ],
    },
    traegheitsmoment: {
      title: "Momento de inercia de un área: calculadora | TRED",
      description: "Calcula el momento de inercia y el módulo resistente de un rectángulo, círculo, tubo, triángulo o perfil en I. Fórmulas, ejemplo y teorema de Steiner.",
      h1: "Calcular el momento de inercia de una sección",
      lead: "Una tabla tumbada se dobla mucho más fácil que puesta de canto. El momento de inercia te dice cuánto.",
      sections: [
        {
          h2: "Calculadora para cinco secciones",
          blocks: ["Elige la forma y escribe las medidas en milímetros. La fórmula aparece justo debajo.", { widget: "inertia" }],
        },
        {
          h2: "La idea: material lejos del centro",
          blocks: [
            "Sujeta una regla tumbada y aprieta: se dobla enseguida. Ponla de canto y casi no cede. El material es el mismo, solo que está más lejos del centro.",
            "Por eso la altura cuenta al cubo. El doble de altura da un momento de inercia ocho veces mayor. Por la misma razón, las vigas de acero llevan las alas gruesas arriba del todo y abajo del todo.",
          ],
        },
        {
          h2: "Ejemplo: ¿tumbada o de canto?",
          blocks: [
            { example: {
              title: "Rectángulo de 40 mm × 60 mm",
              given: "Se busca I en las dos posiciones",
              lines: ["De canto, es decir, b = 40 mm y h = 60 mm:", "Tumbada, es decir, b = 60 mm y h = 40 mm:"],
              tex: [
                String.raw`\begin{aligned}I&=\frac{40\cdot 60^3}{12}\,\mathrm{mm^4}\\[4pt]&=720\,000\,\mathrm{mm^4}=72\,\mathrm{cm^4}\end{aligned}`,
                String.raw`\begin{aligned}I&=\frac{60\cdot 40^3}{12}\,\mathrm{mm^4}\\[4pt]&=320\,000\,\mathrm{mm^4}=32\,\mathrm{cm^4}\end{aligned}`,
              ],
              result: "De canto, la viga es 2,25 veces más rígida que tumbada, con el mismo peso.",
            } },
          ],
        },
        {
          h2: "Secciones compuestas: el teorema de Steiner",
          blocks: [
            "Si una parte no está centrada en el eje común, se suma un término más. Aquí, a es la distancia entre el centro de gravedad de la parte y el eje común.",
            { tex: String.raw`I=\sum\left(I_i+A_i\,a_i^2\right)` },
            { steps: ["Divide la sección en rectángulos, círculos y triángulos.", "Halla el centro de gravedad común.", "Calcula para cada parte su propio I y el término de Steiner.", "Súmalo todo. Los huecos se restan."] },
          ],
        },
        {
          h2: "Errores típicos",
          blocks: [
            { list: [
              "Confundir anchura y altura. La altura siempre es perpendicular al eje de flexión.",
              "Cambiar mal de unidad: 1 cm⁴ son 10 000 mm⁴, no 10.",
              "Sumar módulos resistentes. No funciona: primero se calcula el I total y luego se divide por la distancia al borde.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "¿Es lo mismo que el momento de inercia de masa?", a: "No. El de área dice cuánto resiste una sección a la flexión, por ejemplo en cm⁴. El de masa dice cuánto cuesta hacer girar un cuerpo, en kg · m²." },
        { q: "¿Para qué sirve el módulo resistente?", a: "Para la tensión: σ = M / W. Para la flecha necesitas el momento de inercia." },
        { q: "¿Qué valor uso para la torsión?", a: "En un círculo o un tubo redondo, el momento de inercia polar, que es el doble de I. Las demás formas tienen su propia constante de torsión." },
      ],
    },
    karteikarten: {
      title: "Crear tarjetas de estudio desde un PDF con IA | TRED",
      description: "Convierte tus apuntes en PDF en tarjetas de estudio con IA y empieza a repasar enseguida. Cómo se hace y cómo es una buena tarjeta. Gratis en beta.",
      h1: "Convierte tu PDF en tarjetas de estudio",
      lead: "Escribir tarjetas lleva toda una tarde. TRED lee tu capítulo y te propone las doce primeras para que empieces a estudiar ya.",
      sections: [
        {
          h2: "Cómo se hace",
          blocks: [
            { steps: [
              "Crea una cuenta gratuita y sube tu PDF. También valen Word, PowerPoint y fotos.",
              "Abre tus tarjetas y elige el documento.",
              "TRED escribe hasta doce tarjetas sobre conceptos, fórmulas y métodos.",
              "Empieza a repasar. Si una tarjeta no te gusta, bórrala.",
            ] },
            "Sube mejor un capítulo cada vez que todos los apuntes juntos. De un documento muy largo, TRED solo lee fragmentos para hacer las tarjetas.",
          ],
        },
        {
          h2: "Cómo es una buena tarjeta",
          blocks: [
            "Una buena tarjeta pregunta una sola cosa. Sabes al instante si tu respuesta es correcta. Toca una pregunta para ver la respuesta.",
            { cards: [
              { q: "¿Por qué desaparece la reacción A al tomar momentos respecto a A?", a: "Porque su brazo es cero." },
              { q: "¿Qué le pasa a I si duplicas la altura de un rectángulo?", a: "Se hace ocho veces mayor, porque h cuenta al cubo." },
              { q: "¿Dónde actúa la resultante de una carga triangular?", a: "A un tercio de la longitud, medido desde el lado más cargado." },
              { q: "Mala tarjeta: «Explica la estática». ¿Qué falla?", a: "La pregunta es demasiado grande. Nunca sabes si la has contestado de verdad." },
            ] },
          ],
        },
        {
          h2: "Repasa justo antes de olvidar",
          blocks: [
            "Después de cada tarjeta dices cómo te ha ido: «Otra vez», «Difícil», «Bien» o «Fácil». Una tarjeta que no sabías vuelve al día siguiente. Una fácil tarda mucho más en volver.",
            "Así solo repasas lo que toca hoy. A menudo bastan diez minutos en el autobús.",
          ],
        },
        {
          h2: "Lo que debes comprobar tú",
          blocks: ["Una IA puede leer mal una fórmula, sobre todo en un escaneo malo. Compara las tarjetas nuevas con tus apuntes antes de memorizarlas. Al hacerlo ya te aprendes la mitad."],
        },
      ],
      faq: [
        { q: "¿De verdad es gratis?", a: "Durante la beta, sí, y sin datos de pago. Las funciones de IA tienen un cupo limitado. Repasar tus tarjetas no lo gasta." },
        { q: "¿Cuántas tarjetas salen de un PDF?", a: "Hasta doce por vez. Si repites, TRED deja fuera las preguntas que ya tienes." },
        { q: "¿Puedo escribir mis propias tarjetas?", a: "Sí. También puedes crear tarjetas a partir de una explicación del chat." },
      ],
    },
    zusammenfassen: {
      title: "Resumir apuntes con IA y aprenderlos de verdad | TRED",
      description: "Resume tus apuntes con IA: chuleta con números de página, formulario en PDF y cuatro preguntas para entender de verdad un capítulo.",
      h1: "Resume tus apuntes con IA",
      lead: "120 diapositivas y el examen es la semana que viene. TRED saca lo más importante y te dice en qué página está.",
      sections: [
        {
          h2: "Tres formas de obtener un resumen",
          blocks: [
            { list: [
              "La chuleta: los tres conceptos más difíciles y las tres fórmulas más importantes de tu documento, con su página.",
              "El formulario: las fórmulas de una asignatura en pocas páginas, que puedes guardar en PDF.",
              "Una pregunta en el chat: «Resúmeme el capítulo 3» o «¿Qué fórmulas necesito para el examen?»",
            ] },
            "Sube tus apuntes en PDF, Word o PowerPoint. Con un solo capítulo el resultado es más preciso que con todo el semestre.",
          ],
        },
        {
          h2: "Por qué leer no basta",
          blocks: ["Un resumen ya hecho da tranquilidad, porque todo suena conocido. En el examen descubres que reconocer algo no es lo mismo que saber hacerlo. Usa el resumen como punto de partida, no como meta."],
        },
        {
          h2: "Cuatro preguntas por capítulo",
          blocks: [
            { steps: [
              "¿Qué problema resuelve este capítulo?",
              "¿Qué fórmula necesito y qué significa cada letra?",
              "¿Cómo es un ejercicio típico?",
              "¿Qué error puedo cometer con facilidad?",
            ] },
            "Si contestas las cuatro sin apuntes, has entendido el capítulo.",
          ],
        },
        {
          h2: "Ejemplo: un capítulo en una ficha",
          blocks: [
            { example: {
              title: "Flexión de vigas rectas",
              given: "Problema: ¿aguanta la viga o la tensión es demasiado alta?",
              lines: ["Fórmula de la tensión máxima, en el borde. M es el momento flector y W el módulo resistente:", "Ejercicio típico: M = 4,5 kNm, rectángulo de 40 mm × 60 mm, es decir, W = 24 cm³:"],
              tex: [String.raw`\sigma_{\max}=\frac{M}{W}`, String.raw`\begin{aligned}\sigma_{\max}&=\frac{4\,500\,000\,\mathrm{Nmm}}{24\,000\,\mathrm{mm^3}}\\[4pt]&=187{,}5\,\tfrac{\mathrm{N}}{\mathrm{mm^2}}\end{aligned}`],
              result: "Error fácil: no pasar de kNm a Nmm. 1 kNm son 1 000 000 Nmm.",
            } },
          ],
        },
        {
          h2: "Después: que te pregunten",
          blocks: ["Convierte el capítulo en tarjetas o pide un ejercicio en el chat. Verás enseguida qué te falta, cuando todavía hay tiempo de arreglarlo."],
        },
      ],
      faq: [
        { q: "¿Puede la IA pasar por alto algo importante?", a: "Sí. Un resumen siempre deja algo fuera. Compáralo con el temario de la asignatura y con exámenes de otros años." },
        { q: "¿Cuesta algo?", a: "Durante la beta el acceso es gratuito. Puedes crear tres chuletas al día, y las funciones de IA tienen un cupo limitado." },
        { q: "¿Puedo subir los apuntes de mi profesor?", a: "Si tienes dudas, pregúntaselo. Con los apuntes que has escrito tú, la pregunta no se plantea." },
      ],
    },
  },
};
