import type { PracticePack } from "./types";

export const enPractice: PracticePack = {
  ui: {
    section: {
      title: "Shear force and bending moment calculator",
      shear: "Shear force V",
      moment: "Bending moment M",
      maxShear: "Largest shear force:",
      maxMoment: "Largest moment:",
      at: "at",
      hint: "A positive (sagging) moment is drawn upwards. Some courses draw it on the tension side instead, which flips the curve. The largest shear force is given without its sign; read the sign from the curve.",
    },
    inertia: {
      title: "Cross-section calculator",
      shape: "Cross-section",
      shapes: { rect: "Rectangle", circle: "Circle", pipe: "Pipe", triangle: "Triangle", ibeam: "I-beam" },
      dimensions: { b: "Width", h: "Height", d: "Diameter (inner for a pipe)", D: "Outer diameter", B: "Flange width", H: "Total height", s: "Web thickness", t: "Flange thickness" },
      area: "Area A:",
      i: "Second moment of area I:",
      w: "Section modulus W:",
      invalid: "Check the dimensions: every value must be greater than 0, and inner values must be smaller than outer ones.",
      hint: "Calculated about the horizontal axis through the centroid (dashed). Fillets of the I-beam are ignored, so table values are slightly higher.",
    },
    exercise: { a: "Your reaction A", b: "Your reaction B", check: "Check", right: "Correct! Both reactions are right.", wrong: "Not yet. Look at the moments about A first.", empty: "Enter both reactions as numbers.", solution: "Show the solution" },
  },
  topics: {
    aufgaben: {
      title: "Support Reactions: 5 Practice Problems, Solved | TRED",
      description: "Five support reaction problems with full solutions: point loads, uniform load, triangular load and overhang. Enter your answer and check it right away.",
      h1: "Support reactions: 5 practice problems with solutions",
      lead: "Try first, then look. The problems get harder step by step, and each one comes with the full working.",
      sections: [
        {
          h2: "How to tackle every problem",
          blocks: [
            { steps: [
              "Replace a distributed load with its resultant and mark where it acts.",
              "Take moments about A. That leaves only B unknown.",
              "Get A from the sum of the vertical forces.",
              "Check your result with moments about B.",
            ] },
            "All loads point down, and you assume the reactions point up. There are no horizontal forces here.",
          ],
        },
        {
          h2: "Warming up",
          blocks: [
            { exercise: {
              id: "force",
              title: "Problem 1: one point load",
              given: "A 5 m beam is supported at both ends. A load F = 10 kN acts 2 m from support A.",
              lines: ["Moments about A:", "Vertical forces:"],
              result: "A = 6 kN, B = 4 kN. The load is closer to A, so A carries more.",
            } },
            { exercise: {
              id: "two",
              title: "Problem 2: two point loads",
              given: "The beam is 4 m long. F₁ = 4 kN acts 1 m to the right of A, and F₂ = 8 kN acts 3 m to the right of A.",
              lines: ["Moments about A, each load with its own lever arm:", "Vertical forces:"],
              result: "A = 5 kN, B = 7 kN.",
            } },
          ],
        },
        {
          h2: "With a distributed load",
          blocks: [
            { exercise: {
              id: "mixed",
              title: "Problem 3: uniform load plus a point load",
              given: "A uniform load q = 3 kN/m covers all 6 m. On top of that, F = 6 kN acts 2 m to the right of A.",
              lines: ["Resultant of the uniform load, acting in the middle at 3 m:", "Moments about A:", "Vertical forces:"],
              result: "A = 13 kN, B = 11 kN. Together that makes 24 kN, exactly as much as the loads.",
            } },
            { exercise: {
              id: "triangle",
              title: "Problem 4: triangular load",
              given: "Over 6 m the load grows evenly from 0 at A to 4 kN/m at B.",
              lines: ["Resultant, which is the area of the triangle:", "It acts at two thirds of the length, 4 m to the right of A:", "Vertical forces:"],
              result: "A = 4 kN, B = 8 kN. The support on the heavy side carries twice as much.",
            } },
          ],
        },
        {
          h2: "When the beam overhangs",
          blocks: [
            { exercise: {
              id: "overhang",
              title: "Problem 5: load on the overhang",
              given: "The beam is 6 m long. A sits at the left end, B is 4 m to its right. F = 6 kN pushes down on the free right end.",
              lines: ["Moments about A:", "Vertical forces:"],
              result: "A = −3 kN, B = 9 kN. The minus sign is not a mistake: the left end wants to lift off, and A has to hold it down.",
            } },
            "You know this from a diving board. When you stand at the tip, the bolts at the back are being pulled.",
          ],
        },
        {
          h2: "Keep practising with your own problems",
          blocks: [
            "Upload the problem sheet from your course to TRED. For problems like these, a statics solver does the arithmetic, and TRED asks you for the next step before showing it.",
          ],
        },
      ],
      faq: [
        { q: "Why take moments about a support?", a: "Because the force at that support then has no lever arm and drops out. You are left with one equation and one unknown." },
        { q: "What do I do with an inclined force?", a: "Split it into a horizontal part F · cos α and a vertical part F · sin α, if α is measured from the horizontal. The pinned support takes the horizontal part." },
        { q: "My answer has the wrong sign. What now?", a: "Write down which direction of rotation is positive, then go through the terms one by one. Often just one moment turns the wrong way." },
      ],
    },
    schnittgroessen: {
      title: "Shear Force and Bending Moment Calculator | TRED",
      description: "Draw shear force and bending moment diagrams online for a simply supported beam: maximum moment, a worked example and the mistakes to avoid.",
      h1: "Shear force and bending moment diagrams",
      lead: "Where is the beam loaded the most? Enter your values and see the shear force and the bending moment as curves.",
      sections: [
        {
          h2: "Calculator for a beam on two supports",
          blocks: [
            "Set any load you don't have to 0. Move the force and watch the kink in the moment diagram move with it.",
            { widget: "section" },
          ],
        },
        {
          h2: "What internal forces are",
          blocks: [
            "Imagine sawing through the beam at one point. To stop the left piece from moving, you would have to hold it at the cut. What your hand has to do there is the set of internal forces.",
            { list: [
              "The shear force V stops the two halves from sliding past each other.",
              "The bending moment M stops the beam from folding at that point.",
              "The normal force N pulls or pushes along the beam. With purely vertical loads it is zero.",
            ] },
          ],
        },
        {
          h2: "Worked example",
          blocks: [
            { example: {
              title: "Beam with a point force",
              given: "Given: l = 4 m, F = 6 kN, a = 1 m. Reactions: A = 4.5 kN, B = 1.5 kN",
              lines: ["Cut to the left of the force:", "Moment directly under the force:", "Cut to the right of the force:", "Check at support B, where the moment must be zero:"],
              tex: [
                String.raw`V=A=4.5\,\mathrm{kN}\qquad M(x)=4.5\,\mathrm{kN}\cdot x`,
                String.raw`M(1\,\mathrm{m})=4.5\,\mathrm{kNm}`,
                String.raw`V=A-F=-1.5\,\mathrm{kN}`,
                String.raw`4.5\,\mathrm{kN}\cdot 4\,\mathrm{m}-6\,\mathrm{kN}\cdot 3\,\mathrm{m}=0`,
              ],
              result: "The largest moment is 4.5 kNm, right under the force.",
            } },
          ],
        },
        {
          h2: "Three rules for checking any diagram",
          blocks: [
            { tex: String.raw`\frac{\mathrm{d}M}{\mathrm{d}x}=V\qquad \frac{\mathrm{d}V}{\mathrm{d}x}=-q` },
            { list: [
              "Where a point force acts, V jumps by exactly that force and M has a kink.",
              "Under a uniform load, V falls in a straight line and M is a parabola.",
              "Where V passes through zero, M has a maximum or a minimum.",
            ] },
          ],
        },
        {
          h2: "Common mistakes",
          blocks: [
            { list: [
              "The support reactions are wrong. Then every internal force is wrong too, so check them first.",
              "The full distributed load is used although the cut only contains part of it.",
              "The sign convention changes between the left and right side of the cut. Pick one side and stick to it.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Why does my textbook draw the moment the other way up?", a: "There are two conventions. Some books draw positive moments upwards, others draw them on the tension side of the beam. The values are the same." },
        { q: "Which internal force do I need for the bending stress?", a: "The bending moment. The largest stress at the edge is σ = M / W. The section modulus W depends only on the cross-section." },
        { q: "Can the calculator handle cantilevers?", a: "No, it only covers a beam on two supports. For other systems you can upload your problem to TRED." },
        { q: "Can I use it to design a real part?", a: "No. The calculator is meant for learning. Real parts must be verified by a qualified engineer under the applicable standards." },
      ],
    },
    traegheitsmoment: {
      title: "Second Moment of Area Calculator with Formulas | TRED",
      description: "Calculate the second moment of area and section modulus of a rectangle, circle, pipe, triangle or I-beam. With formulas, example and parallel axis theorem.",
      h1: "Calculating the second moment of area",
      lead: "A plank bends much more easily lying flat than standing on edge. The second moment of area tells you by how much.",
      sections: [
        {
          h2: "Calculator for five cross-sections",
          blocks: ["Choose the shape and enter the dimensions in millimetres. The matching formula appears right below.", { widget: "inertia" }],
        },
        {
          h2: "The idea: material far from the middle",
          blocks: [
            "Hold a ruler flat and press on it: it bends straight away. Turn it on edge and it hardly gives. The material is the same, it just sits further from the middle.",
            "That is why the height counts to the third power. Twice the height means eight times the second moment of area. For the same reason, steel beams have their thick flanges at the very top and bottom.",
          ],
        },
        {
          h2: "Example: flat or on edge?",
          blocks: [
            { example: {
              title: "Rectangle, 40 mm × 60 mm",
              given: "Find: I for both positions",
              lines: ["On edge, so b = 40 mm and h = 60 mm:", "Flat, so b = 60 mm and h = 40 mm:"],
              tex: [
                String.raw`\begin{aligned}I&=\frac{40\cdot 60^3}{12}\,\mathrm{mm^4}\\[4pt]&=720\,000\,\mathrm{mm^4}=72\,\mathrm{cm^4}\end{aligned}`,
                String.raw`\begin{aligned}I&=\frac{60\cdot 40^3}{12}\,\mathrm{mm^4}\\[4pt]&=320\,000\,\mathrm{mm^4}=32\,\mathrm{cm^4}\end{aligned}`,
              ],
              result: "On edge the beam is 2.25 times as stiff as flat, at the same weight.",
            } },
          ],
        },
        {
          h2: "Composite sections: the parallel axis theorem",
          blocks: [
            "If a part does not sit on the common centroidal axis, you add an extra term. Here, a is the distance between the centroid of the part and the common axis.",
            { tex: String.raw`I=\sum\left(I_i+A_i\,a_i^2\right)` },
            { steps: ["Split the section into rectangles, circles and triangles.", "Find the common centroid.", "For each part, work out its own I and the extra term.", "Add everything up. Subtract holes."] },
          ],
        },
        {
          h2: "Common mistakes",
          blocks: [
            { list: [
              "Swapping width and height. The height is always perpendicular to the bending axis.",
              "Converting units wrongly: 1 cm⁴ is 10,000 mm⁴, not 10.",
              "Adding section moduli. That doesn't work: find the total I first, then divide by the distance to the edge.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Is this the same as the moment of inertia?", a: "In structural engineering, many people say “moment of inertia” or “area moment of inertia” for it. The mass moment of inertia is something else: it describes how hard a body is to spin, in kg · m²." },
        { q: "What do I need the section modulus for?", a: "For the stress: σ = M / W. You need the second moment of area for the deflection." },
        { q: "Which value applies to torsion?", a: "For circles and pipes, the polar second moment of area, which is twice I. Other shapes have their own torsion constant." },
      ],
    },
    karteikarten: {
      title: "Make Flashcards From a PDF With AI, for Free | TRED",
      description: "Turn your lecture PDF into flashcards with AI and start learning right away. How it works and how to spot a good card. Free during the beta.",
      h1: "Turn your PDF into flashcards",
      lead: "Writing cards takes a whole afternoon. TRED reads your chapter and suggests the first twelve, so you can start learning straight away.",
      sections: [
        {
          h2: "How it works",
          blocks: [
            { steps: [
              "Create a free account and upload your PDF. Word, PowerPoint and photos work too.",
              "Open your cards and choose the document.",
              "TRED writes up to twelve cards on terms, formulas and methods.",
              "Start learning. If you don't like a card, delete it.",
            ] },
            "Upload single chapters rather than the full set of notes. With a very long document, TRED only reads excerpts for the cards.",
          ],
        },
        {
          h2: "How to spot a good card",
          blocks: [
            "A good card asks exactly one thing. You know at once whether your answer is right. Tap a question to turn it over.",
            { cards: [
              { q: "Why does the reaction A drop out when you take moments about A?", a: "Its lever arm is zero." },
              { q: "What happens to I when you double the height of a rectangle?", a: "It becomes eight times as large, because h counts to the third power." },
              { q: "Where does the resultant of a triangular load act?", a: "At one third of the length, measured from the high side." },
              { q: "Bad card: “Explain statics.” What is wrong with it?", a: "The question is too big. You never know whether you have really answered it." },
            ] },
          ],
        },
        {
          h2: "Review just before you forget",
          blocks: [
            "After each card you say how it went: “Again”, “Hard”, “Good” or “Easy”. A card you didn't know comes back the next day. An easy one stays away much longer.",
            "That way you only review what is due today. Ten minutes on the train are often enough.",
          ],
        },
        {
          h2: "What you should check yourself",
          blocks: ["An AI can misread a formula, especially from a poor scan. Compare new cards with your notes once before you memorise them. You will learn half of them on the way."],
        },
      ],
      faq: [
        { q: "Is it really free?", a: "During the beta, yes, and you don't need payment details. The AI features have a limited allowance. Reviewing your cards doesn't use any of it." },
        { q: "How many cards do I get from one PDF?", a: "Up to twelve per run. If you start again, TRED leaves out questions you already have." },
        { q: "Can I write my own cards?", a: "Yes. You can also have cards made from an explanation in the chat." },
      ],
    },
    zusammenfassen: {
      title: "Summarise Lecture Notes With AI and Learn Them | TRED",
      description: "Summarise lecture notes with AI: a cheat sheet with page numbers, a formula sheet as a PDF, and four questions that help you understand a chapter.",
      h1: "Summarise your lecture notes with AI",
      lead: "120 slides, and the exam is next week. TRED picks out what matters most and tells you which page it is on.",
      sections: [
        {
          h2: "Three ways to get a summary",
          blocks: [
            { list: [
              "Cheat sheet: the three hardest concepts and the three most important formulas in your document, each with its page number.",
              "Formula sheet: the formulas of one subject on a few pages, which you can save as a PDF.",
              "Ask in the chat: “Summarise chapter 3 for me” or “Which formulas do I need for the exam?”",
            ] },
            "Upload your notes as a PDF, Word or PowerPoint file. A single chapter gives a more precise result than the whole semester.",
          ],
        },
        {
          h2: "Why reading is not enough",
          blocks: ["A finished summary feels good, because everything sounds familiar. In the exam you notice that recognising something is not the same as being able to do it. So treat the summary as the start, not the goal."],
        },
        {
          h2: "Four questions per chapter",
          blocks: [
            { steps: [
              "Which problem does this chapter solve?",
              "Which formula do I need, and what does each symbol mean?",
              "What does a typical problem look like?",
              "Which mistake could I easily make?",
            ] },
            "If you can answer all four without your notes, you have understood the chapter.",
          ],
        },
        {
          h2: "Example: one chapter on one sheet",
          blocks: [
            { example: {
              title: "Bending of straight beams",
              given: "Problem: does the beam hold, or is the stress too high?",
              lines: ["Formula for the largest stress at the edge. M is the bending moment, W the section modulus:", "Typical problem: M = 4.5 kNm, rectangle 40 mm × 60 mm, so W = 24 cm³:"],
              tex: [String.raw`\sigma_{\max}=\frac{M}{W}`, String.raw`\begin{aligned}\sigma_{\max}&=\frac{4\,500\,000\,\mathrm{Nmm}}{24\,000\,\mathrm{mm^3}}\\[4pt]&=187.5\,\tfrac{\mathrm{N}}{\mathrm{mm^2}}\end{aligned}`],
              result: "Easy mistake: not converting kNm to Nmm. 1 kNm is 1,000,000 Nmm.",
            } },
          ],
        },
        {
          h2: "Next step: get quizzed",
          blocks: ["Turn the chapter into flashcards, or ask for a practice problem in the chat. You will quickly see what is still missing while there is time to fix it."],
        },
      ],
      faq: [
        { q: "Can the AI miss something important?", a: "Yes. A summary always leaves something out. Compare it with your course outline and with past exams." },
        { q: "Does it cost anything?", a: "Access is free during the beta. You can create three cheat sheets a day, and the AI features have a limited allowance." },
        { q: "Am I allowed to upload my professor's notes?", a: "If in doubt, ask them. With notes you wrote yourself, the question doesn't come up." },
      ],
    },
  },
};
