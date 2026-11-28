const prisma = require('../lib/prisma');


const URGENCY_RANK = { urgent: 3, moderate: 2, low: 1 };


const SINGLE_QUESTION_KEYS = [
  ['severity', /severe|severity/i],        
  ['duration', /how long/i],              
  ['temperature', /temperature/i],        
  ['location', /^where\b/i],               
  ['timing', /^when\b/i],                  
  ['type', /what type|feel like/i],       
];

const SUPPORTED_RULE_KEYS = ['flags', ...SINGLE_QUESTION_KEYS.map(([key]) => key)];

const norm = (v) => String(v).trim().toLowerCase();
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function keyForQuestion(questionText) {
  for (const [key, pattern] of SINGLE_QUESTION_KEYS) {
    if (pattern.test(questionText)) return key;
  }
  return null;
}

function deriveFacts(normalized) {
  const facts = { flags: [] };

  for (const answer of normalized.answers) {
    const values = answer.values.map((v) => norm(v.optionValue));

    if (answer.questionType === 'multi') {
      facts.flags.push(...values);
      continue;
    }

    const key = keyForQuestion(answer.questionText);
    if (key && !has(facts, key)) facts[key] = values[0];
  }

  facts.flags = [...new Set(facts.flags)];
  return facts;
}


function evaluateRule(ruleConditions, facts) {
  if (!isPlainObject(ruleConditions)) return { matches: false };

  let specificity = 0;
  const matchedOn = {};

  for (const [key, expected] of Object.entries(ruleConditions)) {
    if (key === 'flags') {
      if (!Array.isArray(expected) || expected.some((f) => typeof f !== 'string')) {
        return { matches: false };
      }
      const needed = expected.map(norm);
      if (!needed.every((f) => facts.flags.includes(f))) return { matches: false };
      specificity += needed.length;
      matchedOn.flags = needed;
      continue;
    }

    if (!has(facts, key)) return { matches: false }; // patient didn't answer that question

    const allowed = Array.isArray(expected) ? expected : [expected];
    if (allowed.length === 0 || allowed.some((e) => typeof e !== 'string')) {
      return { matches: false };
    }
    if (!allowed.map(norm).includes(facts[key])) return { matches: false };

    specificity += 1;
    matchedOn[key] = facts[key];
  }

  return { matches: true, specificity, matchedOn };
}

function matchRules(facts, rules) {
  const matches = [];

  for (const rule of rules) {
    const result = evaluateRule(rule.ruleConditions, facts);
    if (!result.matches) continue;

    matches.push({
      ruleId: rule.id,
      urgencyLevel: rule.urgencyLevel,
      specificity: result.specificity,
      matchedOn: result.matchedOn,
      recommendedSpecialtyId: rule.recommendedSpecialtyId ?? null,
      matchedConditionIds: rule.matchedConditionIds ?? [],
    });
  }

  matches.sort(
    (a, b) =>
      (URGENCY_RANK[b.urgencyLevel] || 0) - (URGENCY_RANK[a.urgencyLevel] || 0) ||
      b.specificity - a.specificity ||
      a.ruleId - b.ruleId
  );

  return matches;
}

async function runTriage(normalized) {
  const facts = deriveFacts(normalized);

  const rules = await prisma.triageRule.findMany({
    where: { symptomId: normalized.symptomId },
    select: {
      id: true,
      ruleConditions: true,
      matchedConditionIds: true,
      recommendedSpecialtyId: true,
      urgencyLevel: true,
    },
  });

  const matches = matchRules(facts, rules);

  return {
    facts,
    evaluatedRules: rules.length,
    matches,                    
    primary: matches[0] || null, 
  };
}

module.exports = {
  runTriage,
  keyForQuestion,   
  deriveFacts,
  evaluateRule,
  matchRules,
  URGENCY_RANK,
  SUPPORTED_RULE_KEYS,
};
