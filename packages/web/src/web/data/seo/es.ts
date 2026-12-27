import { esPractice } from "./es-practice";
import type { TopicPack } from "./types";

export const es: TopicPack = {
  ui: {
    ...esPractice.ui,
    cta: "Probar gratis",
    note: "Beta: el acceso es gratuito. No pedimos datos de pago.",
    faqTitle: "Preguntas frecuentes",
    moreTitle: "Esto también te puede ayudar",
    closing: "Sube un capítulo y pregunta justo lo que ahora no te sale.",
    storyAlt: "Escena de un vídeo de TRED: dos personajes dibujados junto a una hamburguesa gigante sujeta con una goma elástica.",
    storyCaption: "Escena de un vídeo de TRED sobre la pregunta «¿Por qué se aprietan los tornillos?»: la goma aprieta la hamburguesa como el tornillo aprieta dos piezas.",
    beam: {
      title: "Calculadora de reacciones de apoyo",
      length: "Longitud l",
      force: "Fuerza F",
      position: "Distancia a de la fuerza al apoyo A",
      load: "Carga distribuida q",
      reactionA: "Apoyo A:",
      reactionB: "Apoyo B:",
      invalid: "Revisa los valores: l debe ser mayor que 0 y a debe estar entre 0 y l.",
      drawing: "Viga sobre dos apoyos A y B con una fuerza puntual F y una carga distribuida q",
    },
    plan: {
      title: "¿Cuánto tiempo necesitas?",
      chapters: "Capítulos de todas las asignaturas",
      perDay: "Tiempo de estudio al día",
      result: "Unas {h} horas, repartidas en {d} días de estudio.",
      hint: "Calculado con dos bloques de 2 h 15 por capítulo. Añade los días libres y un margen.",
      blocks: ["2 h 15 (un bloque)", "4 h 30 (dos bloques)", "6 h 45 (tres bloques)"],
    },
  },
  topics: {
    ...esPractice.topics,
    studium: {
      title: "Tutor con IA para la universidad: usa tus apuntes | TRED",
      description: "Un tutor con IA que trabaja con tus propios apuntes: explicaciones en la pizarra, tarjetas, plan de estudio y vídeos cortos. Gratis durante la beta.",
      h1: "Un tutor con IA que conoce tus apuntes",
      lead: "Estás en la diapositiva 47 y hay un paso que no entiendes. TRED lee tus apuntes, te explica ese punto exacto y comprueba si te ha quedado claro.",
      sections: [
        {
          h2: "Qué debe hacer un tutor con IA",
          blocks: [
            "Una solución ya hecha ayuda poco en el examen, donde estás solo ante el papel. Un buen tutor consigue que encuentres tú el siguiente paso.",
            { list: [
              "Parte de tus apuntes, así los símbolos y las fórmulas son los de tu clase.",
              "Te dice qué página conviene releer.",
              "Te hace preguntas en lugar de soltar texto.",
              "Te avisa cuando tu material no responde a la pregunta.",
            ] },
          ],
        },
        {
          h2: "Así se estudia con TRED",
          blocks: [
            { steps: [
              "Sube tus apuntes, diapositivas o exámenes de otros años.",
              "Escribe dónde te has atascado. Basta media frase.",
              "TRED construye la explicación en la pizarra, paso a paso, y te va preguntando.",
              "Convierte el capítulo en tarjetas. Las que no sabías vuelven al día siguiente.",
            ] },
            "Si ya lo has intentado y sigues sin avanzar, puedes pedir la solución. TRED la recorre contigo paso a paso.",
          ],
        },
        {
          h2: "Cuando leer no basta: un vídeo corto",
          blocks: [
            "Algunas ideas solo se entienden con una imagen. TRED puede convertir una pregunta en una pequeña historia dibujada. Eliges por separado el idioma que escuchas y el que lees.",
            { widget: "story" },
          ],
        },
        {
          h2: "Lo que sigue siendo cosa tuya",
          blocks: [
            "Un tutor con IA también se equivoca. Compara los resultados importantes con tus apuntes y termina siempre con ejercicios hechos sin ayuda. Comprueba además si puedes subir material escrito por otras personas. Con tus propias notas no hay problema.",
          ],
        },
      ],
      faq: [
        { q: "¿Para qué asignaturas sirve TRED?", a: "Donde más fuerte es TRED es en ingeniería, porque unos solvers calculan los números. Con tu material también puedes estudiar derecho, medicina o economía." },
        { q: "¿TRED es de pago?", a: "Durante la beta el acceso es gratuito y no se piden datos de pago. Las funciones más pesadas, como los vídeos, gastan un saldo limitado." },
        { q: "¿En qué idiomas responde TRED?", a: "En doce, entre ellos español, alemán, inglés, francés y árabe. Tus apuntes pueden seguir en su idioma original." },
      ],
    },
    ingenieur: {
      title: "Tutor con IA para ingeniería, con cálculo real | TRED",
      description: "Tutor con IA para mecánica, circuitos, termodinámica y matemáticas. Los solvers calculan y la pizarra muestra el método. Con un ejemplo resuelto.",
      h1: "El tutor con IA para estudiantes de ingeniería",
      lead: "En ingeniería, un signo puede cambiar todo el resultado. Por eso TRED separa las tareas: el modelo de lenguaje explica y un solver calcula.",
      sections: [
        {
          h2: "Por qué un modelo de lenguaje falla al calcular",
          blocks: [
            "Un modelo de lenguaje encadena palabras que encajan bien. Para explicar suele funcionar. En un sistema con cinco incógnitas, el resultado puede parecer correcto y ser falso.",
            "TRED pasa esos cálculos a un solver, un programa que da el mismo resultado con los mismos datos. A ti te queda comprobar una cosa: que el enunciado se haya leído bien.",
          ],
        },
        {
          h2: "Un ejemplo de circuitos",
          blocks: [
            { example: {
              title: "Divisor de tensión",
              given: "Datos: U = 12 V, R₁ = 100 Ω, R₂ = 200 Ω en serie",
              lines: ["Por las dos resistencias pasa la misma corriente:", "La tensión en la segunda es:"],
              tex: [String.raw`I=\frac{U}{R_1+R_2}=\frac{12\,\mathrm{V}}{300\,\Omega}=40\,\mathrm{mA}`, String.raw`U_2=I\cdot R_2=40\,\mathrm{mA}\cdot 200\,\Omega=8\,\mathrm{V}`],
              result: "Comprobación: U₁ = 4 V, y 4 V + 8 V = 12 V.",
            } },
            "Acostúmbrate a esa comprobación final. Así detectas la mayoría de los errores de cálculo en el propio examen, cuando aún puedes corregirlos.",
          ],
        },
        {
          h2: "Asignaturas con solver",
          blocks: [
            { list: [
              "Mecánica: reacciones de apoyo y esfuerzos internos",
              "Electrotecnia: circuitos de corriente continua y alterna",
              "Termodinámica: procesos de gases ideales",
              "Matemáticas: derivadas, integrales y sistemas de ecuaciones",
            ] },
            "En otros temas, TRED se apoya en tus apuntes y en fuentes reconocidas. Si una asignatura no tiene solver, te lo dice.",
          ],
        },
        {
          h2: "De entenderlo a saber hacerlo",
          blocks: [
            { steps: [
              "Resuelve un ejercicio de clase con TRED.",
              "Cierra TRED y repite el mismo ejercicio en papel, sin ayuda.",
              "Pide un ejercicio parecido con otros números.",
              "Poco antes del examen, haz uno de otro año con el reloj en marcha.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "¿Puedo hacer una foto del ejercicio?", a: "Sí. TRED lee la foto y te muestra lo que ha reconocido. En los dibujos, revisa los valores antes de calcular." },
        { q: "¿Sirve en primer curso?", a: "Sí. Puedes pedir en cualquier momento un paso más sencillo o una comparación con la vida diaria." },
        { q: "¿Puedo usarlo en trabajos con nota?", a: "Las normas las pone tu universidad. TRED está pensado para aprender: lo que entregas debe ser trabajo tuyo." },
      ],
    },
    mechanik: {
      title: "Aprender mecánica técnica con IA: estática y vigas | TRED",
      description: "Entiende la mecánica técnica: diagrama de cuerpo libre, equilibrio y esfuerzos internos. Con un voladizo resuelto, errores típicos y un tutor con IA.",
      h1: "Aprende mecánica técnica paso a paso",
      lead: "Casi todos los problemas de estática empiezan igual: aislar el cuerpo, plantear el equilibrio y resolver. Si dominas esos tres pasos, lo más difícil está hecho.",
      sections: [
        {
          h2: "El camino para un problema de estática",
          blocks: [
            { steps: [
              "Aísla el cuerpo: quita los apoyos y dibuja en su lugar las fuerzas que ejercen.",
              "Fija los signos: escribe junto al dibujo qué sentido es positivo.",
              "Plantea el equilibrio: dos sumas de fuerzas y una suma de momentos.",
              "Elige bien el punto: donde actúen más fuerzas desconocidas.",
              "Comprueba: toma momentos respecto a otro punto.",
            ] },
            { tex: String.raw`\sum F_x=0\qquad \sum F_y=0\qquad \sum M=0` },
          ],
        },
        {
          h2: "Ejemplo: la viga en voladizo",
          blocks: [
            { example: {
              title: "Voladizo con una fuerza puntual",
              given: "Datos: l = 2 m, F = 3 kN hacia abajo en el extremo libre",
              lines: ["Fuerzas verticales:", "Momentos respecto al empotramiento A:"],
              tex: [String.raw`A_y-F=0\;\Rightarrow\;A_y=3\,\mathrm{kN}`, String.raw`M_A-F\cdot l=0\;\Rightarrow\;M_A=3\,\mathrm{kN}\cdot 2\,\mathrm{m}=6\,\mathrm{kN\,m}`],
              result: "El mayor momento flector está en el empotramiento. Ahí falla primero la viga.",
            } },
            "Puedes notarlo con una regla. Sujétala en el borde de la mesa y empuja el extremo libre: donde más se dobla es junto a tu mano.",
          ],
        },
        {
          h2: "Tres errores que cuestan puntos",
          blocks: [
            { list: [
              "Olvidar el momento del empotramiento. Un empotramiento aporta tres incógnitas: dos fuerzas y un momento.",
              "Sustituir mal la carga distribuida. Su resultante pasa por el centro de gravedad del área de carga: si es triangular, no está en el medio.",
              "Cambiar el criterio de signos a mitad del problema. Un resultado negativo es válido: la fuerza va en el otro sentido.",
            ] },
          ],
        },
        {
          h2: "Cómo te ayuda TRED",
          blocks: [
            "Sube tus apuntes de mecánica y haz tu pregunta. TRED dibuja el esquema en la pizarra, un solver calcula las reacciones y los esfuerzos internos, y tú respondes a preguntas sobre los pasos intermedios. Así practicas con la notación de tu clase.",
          ],
        },
      ],
      faq: [
        { q: "¿Qué son los esfuerzos internos?", a: "El esfuerzo normal, el cortante y el momento flector. Describen lo que se transmite a través de un corte imaginario de la viga." },
        { q: "¿En qué se diferencian la estática y la resistencia de materiales?", a: "La estática busca las fuerzas sobre un cuerpo en reposo. La resistencia de materiales estudia qué provocan dentro de la pieza: tensiones y deformaciones." },
        { q: "¿Cómo preparo un examen de mecánica?", a: "Resuelve muchos problemas sin ayuda y hasta el final. Lee la solución solo cuando tengas un resultado o sepas decir dónde te has atascado." },
      ],
    },
    lagerkraefte: {
      title: "Reacciones de apoyo: calculadora, fórmula, ejemplo | TRED",
      description: "Calcula las reacciones de apoyo de una viga sobre dos apoyos: calculadora en línea, fórmulas, ejemplo resuelto con comprobación y errores típicos.",
      h1: "Calcular las reacciones de apoyo",
      lead: "Una viga descansa sobre dos apoyos y soporta una carga. ¿Cuánto aguanta cada apoyo? Aquí tienes la calculadora y el método que hay detrás.",
      sections: [
        {
          h2: "Calculadora para una viga sobre dos apoyos",
          blocks: [
            "Escribe tus valores. Pon 0 en la carga que no tengas. Las cargas van hacia abajo y las reacciones hacia arriba.",
            { widget: "beam" },
          ],
        },
        {
          h2: "La idea: llevar un tablón entre dos",
          blocks: [
            "Imagina a dos amigos que llevan un tablón con una caja de agua encima. Si la caja está cerca de ti, cargas más. Eso es lo que calculas: el apoyo más cercano a la carga se lleva la parte mayor.",
          ],
        },
        {
          h2: "Las fórmulas",
          blocks: [
            "Para una fuerza F a una distancia a del apoyo A y una carga distribuida q en toda la longitud l:",
            { tex: String.raw`B=\frac{F\,a}{l}+\frac{q\,l}{2}` },
            { tex: String.raw`A=\frac{F\,(l-a)}{l}+\frac{q\,l}{2}` },
            "No hace falta memorizarlas. Las dos salen de la suma de momentos respecto a un apoyo.",
          ],
        },
        {
          h2: "Ejemplo resuelto",
          blocks: [
            { example: {
              title: "Viga con una fuerza puntual",
              given: "Datos: l = 4 m, F = 6 kN, a = 1 m",
              lines: ["Momentos respecto a A. La reacción A desaparece porque su brazo es cero:", "Fuerzas verticales:", "Comprobación con momentos respecto a B:"],
              tex: [
                String.raw`B\cdot 4\,\mathrm{m}-6\,\mathrm{kN}\cdot 1\,\mathrm{m}=0\;\Rightarrow\;B=1{,}5\,\mathrm{kN}`,
                String.raw`A+B-F=0\;\Rightarrow\;A=4{,}5\,\mathrm{kN}`,
                String.raw`6\,\mathrm{kN}\cdot 3\,\mathrm{m}-4{,}5\,\mathrm{kN}\cdot 4\,\mathrm{m}=0`,
              ],
              result: "A = 4,5 kN y B = 1,5 kN. El apoyo A, el más cercano, soporta tres cuartas partes de la carga.",
            } },
          ],
        },
        {
          h2: "Errores típicos",
          blocks: [
            { list: [
              "Poner una fuerza horizontal en el apoyo móvil. Solo empuja en perpendicular a su superficie.",
              "Tratar q como una fuerza. La fuerza es q · l, y actúa en el centro de la carga.",
              "Medir el brazo en diagonal. Cuenta la distancia perpendicular a la línea de acción de la fuerza.",
              "Saltarse la comprobación. Una segunda suma de momentos lleva un minuto.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "¿Qué significa una reacción negativa?", a: "La fuerza va en sentido contrario al que habías supuesto. Pasa, por ejemplo, cuando una carga en un voladizo levanta el otro extremo de la viga." },
        { q: "¿Qué diferencia hay entre apoyo fijo y apoyo móvil?", a: "El fijo sujeta en dos direcciones y el móvil en una. Son tres incógnitas, y el equilibrio da tres ecuaciones." },
        { q: "¿Funciona con tres apoyos?", a: "Normalmente no. Una viga continua sobre tres apoyos es hiperestática: el equilibrio no basta y hay que estudiar también la deformación." },
        { q: "¿Puedo usar la calculadora para una construcción real?", a: "No. Es para aprender. Una estructura real debe comprobarla un profesional según las normas vigentes." },
      ],
    },
    video: {
      title: "Convierte tus apuntes en un vídeo explicativo | TRED",
      description: "Tu pregunta y tus apuntes se convierten en un vídeo corto dibujado. Eliges el idioma que escuchas y el idioma que lees.",
      h1: "Convierte tus apuntes en un vídeo explicativo",
      lead: "Haces una pregunta sobre tu asignatura. TRED te cuenta la respuesta en una pequeña historia dibujada, con voz y una hoja de repaso.",
      sections: [
        {
          h2: "Una historia en lugar de una diapositiva",
          blocks: [
            "Cuando alguien lee una diapositiva en voz alta, desconectas pronto. Una historia se recuerda mejor. Por eso un vídeo de TRED empieza con algo que conoces y desde ahí te lleva a la fórmula.",
            { widget: "story" },
            "Una hoja de repaso al lado reúne los conceptos y las fórmulas. Las citas de tus apuntes aparecen con su número de página.",
          ],
        },
        {
          h2: "Cómo se crea tu vídeo",
          blocks: [
            { steps: [
              "Sube el capítulo correspondiente.",
              "Haz tu pregunta, por ejemplo: «¿Por qué se aprietan los tornillos?»",
              "Debajo de la respuesta, pulsa «Explicar en vídeo».",
              "Elige el idioma que quieres escuchar y el que quieres leer.",
              "Guarda el vídeo. Lo encontrarás en tu página de inicio.",
            ] },
          ],
        },
        {
          h2: "Escuchar en español, leer en alemán",
          blocks: [
            "¿Estudias en Alemania y piensas en español? Escucha la explicación en español y lee los términos técnicos en alemán, tal como saldrán en el examen.",
          ],
        },
        {
          h2: "Una buena pregunta da un buen vídeo",
          blocks: [
            { list: [
              "Pregunta por qué: «¿Por qué el momento flector es máximo en el centro?»",
              "Una sola idea por vídeo, no un capítulo entero.",
              "Sube las páginas de las que se trata. Sin material adecuado, TRED no crea el vídeo.",
              "Haz después un ejercicio. Ahí sabrás si lo has entendido.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "¿Cuánto dura un vídeo?", a: "Poco. El ejemplo de los tornillos dura algo más de un minuto." },
        { q: "¿Puedo enseñar el vídeo en una exposición?", a: "Los vídeos de TRED están hechos para estudiar. Si quieres mostrar uno, cita la fuente y comprueba si puedes usar el contenido de los apuntes." },
        { q: "¿Un vídeo puede tener errores?", a: "Sí, es posible. Las citas de la hoja de repaso llevan el número de página para que puedas consultarlas en tus apuntes." },
      ],
    },
    lernplan: {
      title: "Plan de estudio para exámenes: calcula tu tiempo | TRED",
      description: "Haz un plan de estudio para varios exámenes: calculadora de horas, ejemplo con tres asignaturas y reglas que aguantan incluso un mal día.",
      h1: "Tu plan de estudio para los exámenes",
      lead: "¿Tres exámenes en dos semanas y no sabes por dónde empezar? Un plan responde a la pregunta de qué toca hoy.",
      sections: [
        {
          h2: "Primero: ¿cuánto tiempo necesitas de verdad?",
          blocks: [
            "Suma los capítulos de todas tus asignaturas. Cuenta dos bloques por capítulo: uno para entender y otro para practicar. Un bloque dura 2 h 15.",
            { widget: "plan" },
          ],
        },
        {
          h2: "Ejemplo: tres exámenes",
          blocks: [
            { example: {
              title: "15 capítulos, 4 h 30 al día",
              given: "Mecánica: 6 capítulos · Termodinámica: 5 capítulos · Matemáticas: 4 capítulos",
              lines: ["Dos bloques por capítulo:", "Con dos bloques al día:"],
              tex: [String.raw`15\cdot 2=30\ \text{bloques}=67{,}5\ \text{h}`, String.raw`30\div 2=15\ \text{días de estudio}`],
              result: "Con los domingos libres son dos semanas y media. Con unos días de margen, empieza algo más de tres semanas antes.",
            } },
          ],
        },
        {
          h2: "Cinco reglas para que el plan aguante",
          blocks: [
            { steps: [
              "Empieza por la asignatura más atrasada, no por tu favorita.",
              "Reserva los dos días antes de un examen solo para esa asignatura.",
              "Dedica al menos la mitad del tiempo a resolver ejercicios.",
              "Deja un día libre por semana. También recoge lo que se haya quedado atrás.",
              "Termina la semana con un ejercicio por asignatura, sin ayuda. Verás con sinceridad cómo vas.",
            ] },
          ],
        },
        {
          h2: "TRED hace el plan con tu material",
          blocks: [
            "Sube tus clases. TRED te propone asignaturas y capítulos, tú pones las fechas de los exámenes y el tiempo que tienes al día. Cuando marcas un bloque como hecho, TRED recalcula el resto. También puedes pasar el plan al calendario del móvil.",
          ],
        },
      ],
      faq: [
        { q: "¿Cuándo debo empezar a estudiar?", a: "Depende del número de capítulos. La calculadora te da los días de estudio. Cuéntalos hacia atrás desde el primer examen y añade unos días de margen." },
        { q: "¿Qué hago si voy con retraso?", a: "Recorta primero los resúmenes, no los ejercicios. Haz exámenes de otros años y estudia los temas que se repiten." },
        { q: "¿Cuántas horas al día tienen sentido?", a: "Para mucha gente, cuatro o cinco horas concentradas ya son muchas. Un plan pequeño que cumples vale más que uno grande que dejas a los tres días." },
      ],
    },
  },
};
