import { describe, expect, test } from 'bun:test';
import { findUnnamedCompetitorClaims } from './unnamed-competitor-claims';

/**
 * Vocabulary contract of the unnamed-competitor gate for English: one sample per recognised word, so that
 * dropping a word from a gate regex fails a test here instead of silently letting a claim through. The
 * Chinese, Korean and Japanese contract lives in unnamed-competitor-vocabulary-cjk.test.ts.
 */
const flagged = (line: string): boolean => findUnnamedCompetitorClaims(line).length > 0;
const list = (csv: string): string[] => csv.split(',').map((word) => word.trim());

const NOUNS = list('agent,assistant,framework,product,platform,solution,system,vendor,tool,architecture,app,runtime');
const MODIFIERS = list('open-source,cloud,AI,coding,agent,Agent,memory,CLI,desktop,hosted,chat,personal');
const SUPERLATIVES = list(
  'most,best,deepest,strongest,safest,fastest,simplest,cheapest,easiest,richest,widest,broadest,smartest,highest,lowest,' +
    'largest,biggest,smallest,lightest,strictest,greatest,finest,cleanest,tightest,leanest,newest',
);

describe('English competitor subjects', () => {
  test.each(
    list(
      'only,just,merely,simply,either,often,usually,typically,generally,naively,always,never,rarely,market,lack,lacks,' +
        'miss,skip,skips,force,forces,require,requires,rely,relies,offer,offers,show,shows,ship,ships,treat,treats,' +
        "make,makes,suggest,suggests,don't,doesn't,cannot,can't,fail,fails,bind,binds,lock,locks,ignore,ignores," +
        'leave,leaves,restart,restarts,kill,kills,put,puts,run,runs,do not,does not,have no,has no',
    ),
  )('flags "competitors %s"', (verb) => {
    expect(flagged(`competitors ${verb} it`)).toBe(true);
    expect(flagged(`competitors' ${verb} it`)).toBe(true);
    expect(flagged(`a rival ${verb} it`)).toBe(true);
  });

  test.each(list('tool,tools,agent,agents,framework,frameworks,platform,platforms,orchestration,default,defaults'))(
    'flags "competitor %s"',
    (noun) => {
      expect(flagged(`competitor ${noun}`)).toBe(true);
    },
  );

  test.each(list('unlike,versus,vs.,than,beyond,beat,beats,crush,crushes,outperform,outperforms,outperforming,compared to,compared with,against'))(
    'flags "%s competitors"',
    (word) => {
      expect(flagged(`Myrm is simpler ${word} competitors`)).toBe(true);
      expect(flagged(`Myrm is simpler ${word} most rivals`)).toBe(true);
    },
  );

  test.each(list('most,many,all,any,other,every,typical,the'))('flags "unlike %s competitors"', (quantifier) => {
    expect(flagged(`unlike ${quantifier} competitors`)).toBe(true);
  });

  test.each(list('every,all,most,many,some'))('flags "%s competitors"', (quantifier) => {
    expect(flagged(`${quantifier} competitors fall short`)).toBe(true);
  });

  test.each(['no competitor', 'no competitors', 'no rival', 'no rivals'])('flags "%s"', (phrase) => {
    expect(flagged(`${phrase} does this`)).toBe(true);
  });

  test.each(list('agent,assistant,framework,product,platform,system,vendor,tool'))('flags "competing %s"', (noun) => {
    expect(flagged(`competing ${noun}s hide this`)).toBe(true);
    expect(flagged(`competing open-source ${noun}s hide this`)).toBe(true);
  });

  test('keeps "competing solutions" that name rival outputs inside one task, not rival products', () => {
    expect(flagged('N agents generate competing solutions and the user picks one')).toBe(false);
  });

  test.each(list('competitor,competitors,rival,rivals'))('flags "common %s"', (noun) => {
    expect(flagged(`the common ${noun} here`)).toBe(true);
  });

  test.each(list('failure,failures,pain,pains,weakness,weaknesses,limitation,limitations,gap,gaps'))(
    'flags "competitor %s"',
    (noun) => {
      expect(flagged(`a competitor ${noun} we avoid`)).toBe(true);
    },
  );
});

describe('English generic contrast subjects', () => {
  test.each(NOUNS)('flags "Most %ss" opening a sentence', (noun) => {
    expect(flagged(`Most ${noun}s are closed`)).toBe(true);
  });

  test.each(MODIFIERS)('flags "Most %s agents"', (modifier) => {
    expect(flagged(`Most ${modifier} agents are closed`)).toBe(true);
  });

  test.each(list('most,many,some,typical,traditional,conventional,legacy,naive,other'))('flags "%s agents" opening a sentence', (word) => {
    expect(flagged(`${word} agents are closed`)).toBe(true);
  });

  test.each(['.', '!', '?', ';', ':', '|', '>', '—', '–', ',', '(', '"', '“', '”', '’', ')', ']', '*'])(
    'flags a generic subject after the boundary "%s"',
    (boundary) => {
      expect(flagged(`Myrm stays open${boundary} most agents are closed`)).toBe(true);
    },
  );

  test.each(list('that,which,while,whereas,than,unlike,but'))('flags a generic subject after "%s"', (word) => {
    expect(flagged(`Myrm stays open ${word} legacy agents are closed`)).toBe(true);
  });

  test('flags a generic subject right after a bold marker', () => {
    expect(flagged('**Most agents** are closed')).toBe(true);
  });

  test.each(list('in,for,across,than,unlike,versus'))('flags "%s traditional agents"', (preposition) => {
    expect(flagged(`Myrm differs ${preposition} traditional agents`)).toBe(true);
  });

  test.each(list('most,some,traditional,conventional,typical,naive'))('flags "unlike %s agents"', (word) => {
    expect(flagged(`Myrm differs unlike ${word} agents`)).toBe(true);
  });

  test.each(
    list(
      "do not,does not,don't,doesn't,cannot,can't,lack,miss,skip,fail,never,only,just,still,support,offer,have,ship," +
        'treat,make,require,rely,leave,kill,force,bind,lock,restart,ignore,show,suggest',
    ),
  )('flags "most agents %s" in the middle of a sentence', (verb) => {
    expect(flagged(`Myrm helps because most agents ${verb} it`)).toBe(true);
    expect(flagged(`Myrm helps because many agents ${verb} it`)).toBe(true);
    expect(flagged(`Myrm helps because some agents ${verb} it`)).toBe(true);
  });

  test.each(
    list(
      'approach,approaches,method,methods,solution,solutions,system,systems,framework,frameworks,product,products,tool,' +
        'tools,platform,platforms,agent,agents,assistant,assistants,architecture,architectures,design,designs,' +
        'implementation,implementations,interface,interfaces,verifier,verifiers,SaaS,deployment,deployments',
    ),
  )('flags "traditional %s"', (noun) => {
    expect(flagged(`Myrm replaces the traditional ${noun}`)).toBe(true);
    expect(flagged(`Myrm replaces the conventional ${noun}`)).toBe(true);
    expect(flagged(`Myrm replaces the typical ${noun}`)).toBe(true);
    expect(flagged(`Myrm replaces the traditional hand-built ${noun}`)).toBe(true);
  });

  test.each(['traditional workflow', 'traditional workflows', 'conventional manual workflows'])('flags "%s"', (phrase) => {
    expect(flagged(`Myrm replaces ${phrase}`)).toBe(true);
  });

  test.each(list('agent,agents,vendor,vendors,platform,platforms,giant,giants,assistant,assistants,service,services'))(
    'flags "centralized %s"',
    (noun) => {
      expect(flagged(`unlike centralized ${noun}`)).toBe(true);
      expect(flagged(`Myrm replaces centralised commercial ${noun}`)).toBe(true);
    },
  );
});

describe('English exclusivity and superlatives', () => {
  test.each(list('ships,ship,offers,offer,provides,provide,delivers,deliver,is,are'))('flags "%s the only"', (verb) => {
    expect(flagged(`Myrm ${verb} the only checkpoint tree`)).toBe(true);
  });

  test.each([
    'industry-first',
    'industry first',
    'industry-leading',
    'industry-exclusive',
    'world-first',
    'first-of-its-kind',
    'unrivaled',
    'unrivalled',
    'unparalleled',
    'unmatched',
    'second to none',
    'the only one',
    'the only tool',
    'the only product',
    'the only agent',
    'the only platform',
    'the only framework',
    'the only solution',
    'the only system',
    'only Myrm',
    'Myrm-only',
    'no other agent',
    'no other tools',
    'no other product',
    'no other framework',
    'no other platform',
    'no other solution',
    'no other system',
    'nobody else',
    'no one else',
    'Myrm-exclusive',
    'industry-exclusive',
    'market-exclusive',
    'exclusive to Myrm',
    'exclusive for us',
  ])('flags "%s"', (phrase) => {
    expect(flagged(`This is ${phrase} here`)).toBe(true);
  });

  test.each(list('snapshot,rollback,engine,technology,design,capability,feature,mechanism,architecture'))(
    'flags "our exclusive %s"',
    (noun) => {
      expect(flagged(`our exclusive ${noun}`)).toBe(true);
      expect(flagged(`an exclusive fast ${noun}`)).toBe(true);
    },
  );
});

describe('English superlatives that hold against the whole market', () => {
  test.each(SUPERLATIVES)('flags "the %s option" scoped to the market or to any product', (word) => {
    for (const preposition of list('in,on,across,of')) {
      for (const scope of list('market,industry,space,category')) {
        expect(flagged(`This is the ${word} option ${preposition} the AI agent ${scope}`)).toBe(true);
      }
    }
    expect(flagged(`This is the ${word} option of any market`)).toBe(true);
    expect(flagged(`This is the ${word} protection of any AI agent platform`)).toBe(true);
  });

  test.each(NOUNS)('flags "the deepest protection of any %s"', (noun) => {
    expect(flagged(`This is the deepest privacy protection of any AI agent ${noun}`)).toBe(true);
  });

  test.each(list('complete,comprehensive,advanced,powerful,sophisticated,secure,transparent,private,capable'))(
    'flags "the most %s implementation"',
    (adjective) => {
      for (const noun of list('implementation,implementations,platform,platforms,solution,solutions,framework,frameworks,system,systems,agent,agents,assistant,assistants,product,products')) {
        expect(flagged(`Myrm is the most ${adjective} ${noun}`)).toBe(true);
      }
      expect(flagged(`Myrm is the most ${adjective} open-source implementation`)).toBe(true);
    },
  );

  test('keeps superlatives that have no market scope and are not about a product', () => {
    for (const phrase of [
      'The fastest way to connect popular services',
      'Assigned the most powerful code generation model',
      'Routes requests to the most cost-effective model tier',
      'the best of any retry attempt is kept',
      'the latest request in the queue',
      'Read the manifest of any agent plugin',
      'the latest checkpoint of any agent session',
      'the request of any agent in the thread',
      'not on being the strongest pure coding agent',
    ]) {
      expect(flagged(phrase)).toBe(false);
    }
  });
});
