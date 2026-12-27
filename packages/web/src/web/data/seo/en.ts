import { enPractice } from "./en-practice";
import type { TopicPack } from "./types";

export const en: TopicPack = {
  ui: {
    ...enPractice.ui,
    cta: "Try for free",
    note: "Beta: access is free. No payment details needed.",
    faqTitle: "Frequently asked questions",
    moreTitle: "You may also find this useful",
    closing: "Upload one chapter and ask the question you are stuck on right now.",
    storyAlt: "Scene from a TRED video: two cartoon characters stand next to a giant burger held together by a rubber band.",
    storyCaption: "Scene from a TRED video on the question “Why do we tighten bolts?”: the rubber band squeezes the burger the way a bolt squeezes two parts.",
    beam: {
      title: "Support reaction calculator",
      length: "Length l",
      force: "Force F",
      position: "Distance a of the force from A",
      load: "Distributed load q",
      reactionA: "Support A:",
      reactionB: "Support B:",
      invalid: "Check your values: l must be greater than 0, and a must lie between 0 and l.",
      drawing: "Beam on two supports A and B with a point force F and a distributed load q",
    },
    plan: {
      title: "How much time do you need?",
      chapters: "Chapters across all subjects",
      perDay: "Study time per day",
      result: "About {h} hours, spread over {d} study days.",
      hint: "Based on two blocks of 2 h 15 per chapter. Days off and buffer come on top.",
      blocks: ["2 h 15 (one block)", "4 h 30 (two blocks)", "6 h 45 (three blocks)"],
    },
  },
  topics: {
    ...enPractice.topics,
    studium: {
      title: "AI Tutor for University: Learn From Your Own Notes | TRED",
      description: "An AI tutor that works with your own lecture notes: whiteboard explanations, flashcards, a study plan and short videos. Free during the beta.",
      h1: "An AI tutor that knows your lecture notes",
      lead: "You are staring at slide 47 and one step makes no sense. TRED reads your notes, explains that exact spot and checks whether it clicked.",
      sections: [
        {
          h2: "What an AI tutor should do for you",
          blocks: [
            "A finished solution won't help much in the exam, where you sit alone with a sheet of paper. A good tutor gets you to find the next step yourself.",
            { list: [
              "It works from your notes, so symbols, formulas and terms match your course.",
              "It tells you which page to go back to.",
              "It asks you questions instead of just producing text.",
              "It says so when your material doesn't cover a question.",
            ] },
          ],
        },
        {
          h2: "How you study with TRED",
          blocks: [
            { steps: [
              "Upload your notes, slides or past exams.",
              "Write where you are stuck. Half a sentence is enough.",
              "TRED builds the explanation step by step on the board and asks you questions along the way.",
              "Turn the chapter into flashcards. What you didn't know comes back the next day.",
            ] },
            "If you have tried it yourself and still can't get further, you can ask for the solution. TRED then walks you through it step by step.",
          ],
        },
        {
          h2: "When reading isn't enough: a short video",
          blocks: [
            "Some ideas only make sense with a picture. TRED can turn a question into a short cartoon story. You choose the language you hear and the language you read separately.",
            { widget: "story" },
          ],
        },
        {
          h2: "Where you still need to think for yourself",
          blocks: [
            "AI tutors make mistakes too. Compare important results with your notes, and finish by solving problems alone, without help. Also check whether you are allowed to upload material written by others. Your own notes are not a problem.",
          ],
        },
      ],
      faq: [
        { q: "Which subjects is TRED made for?", a: "TRED is strongest in engineering, where dedicated solvers compute the numbers. With your own material you can also study law, medicine or economics." },
        { q: "Does TRED cost anything?", a: "Access is free during the beta and you don't need payment details. Demanding features such as videos use up a limited credit balance." },
        { q: "Which languages does TRED answer in?", a: "Twelve, including English, German, French, Spanish and Arabic. Your notes can stay in their original language." },
      ],
    },
    ingenieur: {
      title: "AI Tutor for Engineering Students, With Real Solvers | TRED",
      description: "AI tutor for mechanics, circuits, thermodynamics and maths. Solvers compute the numbers, the whiteboard shows the method. Includes a worked example.",
      h1: "The AI tutor for engineering students",
      lead: "In engineering, a single sign can decide the result. So TRED splits the work: the language model explains, a solver does the maths.",
      sections: [
        {
          h2: "Why language models get calculations wrong",
          blocks: [
            "A language model continues with words that fit well together. For an explanation, that often works. For a system of equations with five unknowns, the result can look right and still be wrong.",
            "TRED therefore hands such calculations to a solver, a program that returns the same result for the same input. What you should still check is whether the problem was read correctly.",
          ],
        },
        {
          h2: "An example from circuit theory",
          blocks: [
            { example: {
              title: "Voltage divider",
              given: "Given: V = 12 V, R₁ = 100 Ω, R₂ = 200 Ω in series",
              lines: ["The same current flows through both resistors:", "The voltage across the second resistor is:"],
              tex: [String.raw`I=\frac{V}{R_1+R_2}=\frac{12\,\mathrm{V}}{300\,\Omega}=40\,\mathrm{mA}`, String.raw`V_2=I\cdot R_2=40\,\mathrm{mA}\cdot 200\,\Omega=8\,\mathrm{V}`],
              result: "Check: V₁ = 4 V, and 4 V + 8 V = 12 V.",
            } },
            "The check at the end matters. Make it a habit and you will catch most slips while you are still in the exam.",
          ],
        },
        {
          h2: "Subjects with a solver",
          blocks: [
            { list: [
              "Engineering mechanics: support reactions and internal forces",
              "Electrical engineering: DC and AC circuits",
              "Thermodynamics: processes of ideal gases",
              "Mathematics: derivatives, integrals, systems of equations",
            ] },
            "For other topics, TRED relies on your notes and on recognised sources. If a subject has no solver, TRED tells you.",
          ],
        },
        {
          h2: "From watching to doing",
          blocks: [
            { steps: [
              "Work through one problem from your exercise sheet with TRED.",
              "Close TRED and solve the same problem alone on paper.",
              "Ask for a similar problem with different numbers.",
              "Shortly before the exam, do a past paper against the clock.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Can I take a photo of a problem?", a: "Yes. TRED reads the photo and shows you what it recognised. With sketches, check the values before you start calculating." },
        { q: "Is TRED useful in first year?", a: "Yes. You can ask for a simpler step or an everyday comparison at any time." },
        { q: "Can I use it for graded homework?", a: "Your university sets the rules. TRED is built for learning: what you hand in should be your own work." },
      ],
    },
    mechanik: {
      title: "Learn Engineering Mechanics With AI: Statics First | TRED",
      description: "Understand engineering mechanics: free-body diagrams, equilibrium, internal forces. With a worked cantilever, common mistakes and an AI tutor to practise with.",
      h1: "Learn engineering mechanics, step by step",
      lead: "Almost every statics problem starts the same way: draw the free body, write the equilibrium, solve. Once those three steps are solid, the hardest part is behind you.",
      sections: [
        {
          h2: "A route through any statics problem",
          blocks: [
            { steps: [
              "Free-body diagram: remove the supports and draw the forces they exert instead.",
              "Signs: write next to the sketch which direction is positive.",
              "Equilibrium: two force sums and one moment sum.",
              "Pick a smart reference point, ideally where most unknown forces act.",
              "Check: take moments about a second point.",
            ] },
            { tex: String.raw`\sum F_x=0\qquad \sum F_y=0\qquad \sum M=0` },
          ],
        },
        {
          h2: "Example: the cantilever beam",
          blocks: [
            { example: {
              title: "Cantilever with a point force",
              given: "Given: l = 2 m, F = 3 kN downwards at the free end",
              lines: ["Vertical forces:", "Moments about the fixed end A:"],
              tex: [String.raw`A_y-F=0\;\Rightarrow\;A_y=3\,\mathrm{kN}`, String.raw`M_A-F\cdot l=0\;\Rightarrow\;M_A=3\,\mathrm{kN}\cdot 2\,\mathrm{m}=6\,\mathrm{kN\,m}`],
              result: "The largest bending moment is at the fixed end. That is where the beam fails first.",
            } },
            "You can feel this with a ruler. Hold it at the edge of a table and push down on the free end: it bends most right next to your hand.",
          ],
        },
        {
          h2: "Three mistakes that cost marks",
          blocks: [
            { list: [
              "The fixed-end moment is missing from the diagram. A fixed support provides three things: two forces and one moment.",
              "The distributed load is replaced incorrectly. Its resultant acts at the centroid of the load area, so for a triangular load it is not in the middle.",
              "The sign convention changes halfway through. A negative result is fine: the force simply points the other way.",
            ] },
          ],
        },
        {
          h2: "How TRED helps",
          blocks: [
            "Upload your mechanics notes and ask your question. TRED draws the sketch on the board, a statics solver computes support reactions and internal forces, and you get questions about the steps in between. You practise with the notation your lecturer uses.",
          ],
        },
      ],
      faq: [
        { q: "What is the difference between statics and strength of materials?", a: "Statics deals with bodies at rest and the forces acting on them. Strength of materials asks what those forces do inside the part: stress, strain and deformation." },
        { q: "What are internal forces?", a: "Normal force, shear force and bending moment. They describe what a beam transmits across an imaginary cut." },
        { q: "What is the best way to prepare for a mechanics exam?", a: "Solve many problems alone, all the way to the end. Only read the model solution once you have a result or can say exactly where you are stuck." },
      ],
    },
    lagerkraefte: {
      title: "Support Reactions Calculator, Formula and Example | TRED",
      description: "Calculate the support reactions of a simply supported beam: online calculator for a point force and a uniform load, formulas, worked example and common mistakes.",
      h1: "Calculating support reactions",
      lead: "A beam rests on two supports and carries a load. How much does each support take? Here is the calculator, and the method behind it.",
      sections: [
        {
          h2: "Calculator for a beam on two supports",
          blocks: [
            "Enter your values. Set any load you don't have to 0. Loads point down, reactions point up.",
            { widget: "beam" },
          ],
        },
        {
          h2: "The idea: carrying a plank together",
          blocks: [
            "Imagine two friends carrying a plank with a crate of water on it. If the crate is close to you, you carry more. That is exactly what you calculate: the support nearer the load takes the larger share.",
          ],
        },
        {
          h2: "The formulas",
          blocks: [
            "For a point force F at distance a from support A, and a uniform load q over the full length l:",
            { tex: String.raw`B=\frac{F\,a}{l}+\frac{q\,l}{2}` },
            { tex: String.raw`A=\frac{F\,(l-a)}{l}+\frac{q\,l}{2}` },
            "You don't need to memorise them. Both follow from taking moments about one support.",
          ],
        },
        {
          h2: "Worked example",
          blocks: [
            { example: {
              title: "Beam with a point force",
              given: "Given: l = 4 m, F = 6 kN, a = 1 m",
              lines: ["Moments about A. The reaction A drops out because its lever arm is zero:", "Vertical forces:", "Check with moments about B:"],
              tex: [
                String.raw`B\cdot 4\,\mathrm{m}-6\,\mathrm{kN}\cdot 1\,\mathrm{m}=0\;\Rightarrow\;B=1.5\,\mathrm{kN}`,
                String.raw`A+B-F=0\;\Rightarrow\;A=4.5\,\mathrm{kN}`,
                String.raw`6\,\mathrm{kN}\cdot 3\,\mathrm{m}-4.5\,\mathrm{kN}\cdot 4\,\mathrm{m}=0`,
              ],
              result: "A = 4.5 kN and B = 1.5 kN. The nearer support A carries three quarters of the load.",
            } },
          ],
        },
        {
          h2: "Common mistakes",
          blocks: [
            { list: [
              "Giving the roller a horizontal force. A roller only pushes at right angles to its track.",
              "Treating q as a force. Only q · l is a force, and it acts at the middle of the load.",
              "Measuring the lever arm at an angle. What counts is the perpendicular distance to the force's line of action.",
              "Skipping the check. A second moment equation takes a minute.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "What does a negative reaction mean?", a: "The force points opposite to the direction you assumed. This happens, for example, when a load on an overhang lifts the beam at the other end." },
        { q: "What is a simply supported beam?", a: "A beam with one pin and one roller. The pin holds it in two directions, the roller in one, so three equations are enough." },
        { q: "Does this work with three supports?", a: "Usually not. A continuous beam on three supports is statically indeterminate: equilibrium alone is not enough, you also need the deformation." },
        { q: "Can I use the calculator for a real structure?", a: "No. It is meant for learning. Real structures must be verified by a qualified engineer under the applicable standards." },
      ],
    },
    video: {
      title: "Turn Lecture Notes Into an Explainer Video | TRED",
      description: "Your question and your lecture notes become a short cartoon explainer video. Choose which language you hear and which one you read.",
      h1: "Turn your lecture notes into a video",
      lead: "You ask a question about your course. TRED tells you the answer as a short cartoon story, with a voice and a memo sheet.",
      sections: [
        {
          h2: "A story instead of a slide",
          blocks: [
            "When someone reads a slide aloud, attention fades quickly. A story is easier to remember. That is why a TRED video starts with something you know and leads from there to the formula.",
            { widget: "story" },
            "A memo sheet at the side collects the terms and formulas. Quotes from your notes appear there with their page number.",
          ],
        },
        {
          h2: "How your video is made",
          blocks: [
            { steps: [
              "Upload the chapter in question.",
              "Ask your question, for example: “Why do we tighten bolts?”",
              "Click “Explain as video” below the answer.",
              "Choose the language you want to hear and the language you want to read.",
              "Save the video. You will find it again on your start page.",
            ] },
          ],
        },
        {
          h2: "Listen in your language, read in your course's",
          blocks: [
            "Are you studying abroad? Listen to the explanation in English, for example, and read the technical terms in German, exactly as they appear in the exam.",
          ],
        },
        {
          h2: "Good questions make good videos",
          blocks: [
            { list: [
              "Ask why: “Why is the bending moment largest in the middle?”",
              "Stick to one idea per video, not a whole chapter.",
              "Upload the relevant pages. Without suitable material, TRED won't create a video.",
              "Solve a problem afterwards. Only then do you know whether you understood it.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "How long is a video?", a: "Short. The example about bolts runs a little over a minute." },
        { q: "Can I show the video in a presentation?", a: "TRED videos are made for studying. If you want to show one, name the source and check whether you may use the content from the notes." },
        { q: "Can a video contain mistakes?", a: "Yes, that is possible. This is why quotes on the memo sheet come with a page number: you can look them up in your notes." },
      ],
    },
    lernplan: {
      title: "Exam Study Plan: Calculate the Time You Need | TRED",
      description: "Build a study plan for several exams: a calculator for study hours, an example with three subjects and rules that survive a bad day.",
      h1: "A study plan for exam season",
      lead: "Three exams in two weeks and no idea where to start? A plan answers the question of what to do today.",
      sections: [
        {
          h2: "First: how much time do you really need?",
          blocks: [
            "Add up the chapters of all your subjects. Allow two blocks per chapter: one to understand, one to practise. A block lasts 2 h 15.",
            { widget: "plan" },
          ],
        },
        {
          h2: "Example: three exams",
          blocks: [
            { example: {
              title: "15 chapters, 4 h 30 a day",
              given: "Mechanics: 6 chapters · Thermodynamics: 5 chapters · Maths: 4 chapters",
              lines: ["Two blocks per chapter:", "At two blocks a day:"],
              tex: [String.raw`15\cdot 2=30\ \text{blocks}=67.5\ \text{h}`, String.raw`30\div 2=15\ \text{study days}`],
              result: "With Sundays off, that is two and a half weeks. Add a few days of buffer and you start a good three weeks ahead.",
            } },
          ],
        },
        {
          h2: "Five rules that keep a plan alive",
          blocks: [
            { steps: [
              "Start with the subject that is furthest behind, not your favourite.",
              "Keep the two days before an exam for that subject only.",
              "Spend at least half the time solving problems rather than reading.",
              "Leave one day a week free. It also absorbs whatever slipped.",
              "End the week with one problem per subject, without help. It shows you honestly where you stand.",
            ] },
          ],
        },
        {
          h2: "TRED builds the plan from your material",
          blocks: [
            "Upload your lectures. TRED suggests subjects and chapters, you enter the exam dates and choose how much time you have each day. When you tick off a block, TRED recalculates the rest. You can also add the plan to your phone's calendar.",
          ],
        },
      ],
      faq: [
        { q: "When should I start studying?", a: "It depends on the number of chapters. The calculator above gives you the study days. Count them back from your first exam and add a few days of buffer." },
        { q: "What if I fall behind?", a: "Cut the summaries first, not the practice. Work through past papers and learn the topics that keep coming up." },
        { q: "How many hours a day make sense?", a: "For many people, four to five focused hours are already a lot. A smaller plan you keep beats a big one you drop after three days." },
      ],
    },
  },
};
