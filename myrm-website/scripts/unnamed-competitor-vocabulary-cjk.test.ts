import { describe, expect, test } from 'bun:test';
import { findUnnamedCompetitorClaims } from './unnamed-competitor-claims';

/**
 * Vocabulary contract of the unnamed-competitor gate for Chinese, Korean and Japanese: one sample per
 * recognised word, so that dropping a word from a gate regex fails a test here instead of silently letting a
 * claim through. The English contract lives in unnamed-competitor-vocabulary.test.ts.
 */
const flagged = (line: string): boolean => findUnnamedCompetitorClaims(line).length > 0;
const list = (csv: string): string[] => csv.split(',').map((word) => word.trim());

describe('Chinese competitor and generic subjects', () => {
  const COMPETITORS = list('竞品,竞争对手,友商,同行');

  test.each(
    list(
      '都,普遍,通常,往往,常常,经常,大多,多数,基本,只,仅,还,却,并,没有,没,无,缺,不,要么,必须,需要,依赖,强制,绑定,锁,把,将,让,给,靠,用,做,会,能,已,' +
        '一般,一律,是,有,喜欢,爱,擅长,主打,宣传,声称,号称',
    ),
  )('flags "竞品%s"', (predicate) => {
    for (const noun of COMPETITORS) {
      expect(flagged(`${noun}${predicate}这个功能`)).toBe(true);
    }
    expect(flagged(`竞品们${predicate}这个功能`)).toBe(true);
  });

  test.each(list('比,像,对比,相比,不同于,区别于,超越,碾压,胜过,优于,领先,对标'))('flags "%s竞品"', (word) => {
    for (const noun of COMPETITORS) {
      expect(flagged(`Myrm ${word}${noun}`)).toBe(true);
    }
    expect(flagged(`Myrm ${word}所有竞品`)).toBe(true);
    expect(flagged(`Myrm ${word}其他竞品`)).toBe(true);
  });

  test.each(list('各家,所有,大多数,多数,普遍,多家'))('flags "%s竞品"', (quantifier) => {
    expect(flagged(`${quantifier}竞品都这样`)).toBe(true);
  });

  test.each(['竞品式', '竞品通病', '无竞品', '没有竞品'])('flags "%s"', (phrase) => {
    expect(flagged(`这是${phrase}的做法`)).toBe(true);
  });

  test.each(list('在,于'))('flags "%s竞品中" as a place where competitors do something', (preposition) => {
    for (const place of list('中,里,那边')) {
      expect(flagged(`${preposition}竞品${place}，用户要手动复制`)).toBe(true);
    }
  });

  test.each(list('别人,别家,别的,多数,大多数,大部分,很多,许多,传统,常见,一般,同类'))('flags "%s Agent" opening a sentence', (word) => {
    expect(flagged(`${word}的 Agent 不支持回滚`)).toBe(true);
    expect(flagged(`${word} AI 助手不支持回滚`)).toBe(true);
  });

  test.each(list('Agent,agent,智能体,助手,框架,产品,工具,平台,方案,系统,应用,厂商,软件,架构,记忆系统'))('flags "多数%s"', (noun) => {
    expect(flagged(`Myrm 不同，因为多数${noun}都只存对话`)).toBe(true);
    expect(flagged(`在传统${noun}里需要手工拼接`)).toBe(true);
  });

  test.each(list('多数,大多数,大部分,传统,常见,一般,同类'))('flags "在%s产品"', (word) => {
    expect(flagged(`Myrm 的差别在于在${word}产品里不存在`)).toBe(true);
    expect(flagged(`Myrm 的差别在于相比${word}产品`)).toBe(true);
  });

  test.each(list('多数,大多数,大部分,很多,许多,多家'))('flags "%s开源 Agent"', (quantifier) => {
    expect(flagged(`所以${quantifier}开源 Agent 做不到`)).toBe(true);
    expect(flagged(`所以${quantifier}商业 AI 助手做不到`)).toBe(true);
    expect(flagged(`所以${quantifier}闭源产品做不到`)).toBe(true);
  });

  test.each(list('方式,做法,工作流,审查者,验证者,界面,聊天界面,熔断器,云端,部署'))('flags "传统%s"', (noun) => {
    expect(flagged(`Myrm 取代传统${noun}`)).toBe(true);
    expect(flagged(`Myrm 取代传统的${noun}`)).toBe(true);
  });

  test.each(['中心化大厂', '中心化商业', '典型 SaaS', '典型记忆系统', '典型 Agent'])('flags "%s"', (phrase) => {
    expect(flagged(`不同于${phrase}的做法`)).toBe(true);
  });

  test.each(list('其他,其它,其余'))('flags "%s" + a product noun + an absolute predicate opening a sentence', (word) => {
    for (const noun of list('工具,产品,框架,方案,厂商,助手,记忆系统')) {
      expect(flagged(`${word}${noun}需要手动整理`)).toBe(true);
    }
    expect(flagged(`${word}的 AI 助手都不支持回滚`)).toBe(true);
  });

  test.each(list('都,普遍,通常,往往,大多,多数,基本,只,仅,没有,没,无,缺,不,必须,需要,依赖,强制,绑定,一律'))(
    'flags "其他工具%s"',
    (predicate) => {
      expect(flagged(`其他工具${predicate}这个功能`)).toBe(true);
      expect(flagged(`其他工具们${predicate}这个功能`)).toBe(true);
    },
  );

  test('reads 其他 as a plain determiner for peers, migration sources and mid-sentence uses', () => {
    for (const phrase of [
      '其他 Agent 不受影响',
      '其它智能体都不会收到这条消息',
      '其他工具也可以使用',
      '从其他 Agent 迁移',
      '需要其他平台或安装方式？',
      '承载其他厂商的模型',
    ]) {
      expect(flagged(phrase)).toBe(false);
    }
  });

  test.each(
    list(
      '业界唯一,业界首创,业界首个,业界首款,业界首家,业界领先,业界顶尖,业界第一,业内唯一,行业领先,全球唯一,全球首创,全球首个,全球首款,全球首家,' +
        '独家,独有,独创,首创,绝无仅有,无出其右,别无二家,唯一支持,唯一提供,唯一具备,唯一实现,唯一做到,唯一一个支持,唯一一款提供',
    ),
  )('flags "%s"', (phrase) => {
    expect(flagged(`Myrm 是${phrase}的选择`)).toBe(true);
  });

  test.each(list('Agent,agent,智能体,助手,框架,产品,工具,平台,方案,系统,应用,厂商,软件,架构,记忆系统'))('flags "朴素%s"', (noun) => {
    expect(flagged(`会导致朴素${noun}盲目使用失效上下文`)).toBe(true);
    expect(flagged(`会导致朴素 AI ${noun}盲目使用失效上下文`)).toBe(true);
  });

  test.each(list('市场上,市场中,市面上,业界,行业内,同类产品中,所有产品中'))('flags a superlative scoped by "%s"', (scope) => {
    expect(flagged(`这是${scope}最透明的计费面板`)).toBe(true);
    expect(flagged(`${scope}隐私保护最深的 AI Agent 平台`)).toBe(true);
  });

  test.each(
    list('完整,全面,先进,强大,强,安全,透明,私密,深,广,丰富,可靠,成熟,灵活,严格,高效,快,便宜,省钱,好,优秀,智能,专业,彻底,细,佳'),
  )('flags "市场上最%s"', (adjective) => {
    expect(flagged(`市场上最${adjective}的方案`)).toBe(true);
  });

  test.each(list('完整,全面,先进,强大,安全,透明,私密,可靠,成熟'))('flags "最%s的" before a product noun', (adjective) => {
    for (const noun of list('实现,平台,方案,系统,产品,工具,框架,Agent,助手')) {
      expect(flagged(`这是最${adjective}的${noun}`)).toBe(true);
    }
  });

  test('keeps best practice, ordinary superlatives and an unscoped 最', () => {
    for (const phrase of [
      '默认值对齐业界最佳实践',
      '系统自动选择最优模型',
      '你最常发的消息获得最快回复',
      '精确级（Shell 默认，最安全）',
      '市场上常见的做法是外挂一个服务',
    ]) {
      expect(flagged(phrase)).toBe(false);
    }
  });
});

describe('Korean competitor and generic subjects', () => {
  test.each(list('경쟁사,경쟁업체,경쟁자,경쟁 제품,경쟁제품'))('flags "%s" with a particle', (noun) => {
    for (const particle of list('는,은,들,이,가,의,들은,들이,들의,과,와,도,만')) {
      expect(flagged(`${noun}${particle} 지원하지 않습니다`)).toBe(true);
    }
  });

  test.each(list('는,가,의,들,제품'))('flags "타사%s"', (particle) => {
    expect(flagged(`타사${particle} 이렇게 합니다`)).toBe(true);
  });

  test.each(list('다른,대부분의,많은,일반적인,기존'))('flags "%s 에이전트는" opening a sentence', (word) => {
    for (const noun of list('에이전트,제품,프레임워크,도구,서비스,메모리 시스템,플랫폼,솔루션')) {
      expect(flagged(`${word} ${noun}는 되돌릴 수 없습니다`)).toBe(true);
    }
    expect(flagged(`${word} AI 에이전트들은 되돌릴 수 없습니다`)).toBe(true);
  });

  test.each(list('전통적인,기존의,기존'))('flags "%s 방식은"', (word) => {
    for (const noun of list('에이전트,제품,프레임워크,도구,서비스,플랫폼,솔루션,방식')) {
      expect(flagged(`${word} ${noun}은 되돌릴 수 없습니다`)).toBe(true);
    }
  });

  test.each(['업계 최초', '업계 유일', '업계 최고', '업계 선도', '세계 최초', '유일무이', '(독점)', '독점 기능', '독자 기술'])(
    'flags "%s"',
    (phrase) => {
      expect(flagged(`Myrm은 ${phrase}입니다`)).toBe(true);
    },
  );

  test.each(list('시장,업계'))('flags a superlative scoped by "%s"', (scope) => {
    for (const particle of list('에서,내,에서는')) {
      expect(flagged(`${scope}${particle} 가장 투명한 청구 패널입니다`)).toBe(true);
    }
  });
});

describe('Japanese competitor and generic subjects', () => {
  test.each(['競合は', '他社は', '競合製品は', '他社ツールは', '他社のほとんど', '競合と違い', '他社にはない'])('flags "%s"', (phrase) => {
    expect(flagged(`${phrase}巻き戻せません`)).toBe(true);
  });

  test.each(list('他の,ほとんどの,多くの,従来の,一般的な'))('flags "%sエージェントは"', (word) => {
    for (const noun of list('エージェント,製品,ツール,フレームワーク,サービス,システム,プラットフォーム,アーキテクチャ,アシスタント')) {
      for (const particle of list('は,が,では')) {
        expect(flagged(`${word}${noun}${particle}巻き戻せません`)).toBe(true);
      }
    }
    expect(flagged(`${word}AIエージェントは巻き戻せません`)).toBe(true);
  });

  test.each(list('多くの,ほとんどの,大半の,一部の,従来の,一般的な,典型的な'))('flags "%s…ツールの"', (word) => {
    for (const noun of list('SaaS,構成,ワークフロー,検証者,UI,エージェント')) {
      expect(flagged(`${word}自動化${noun}では巻き戻せません`)).toBe(true);
    }
  });

  test.each(list('多くは,ほとんどは,大半は'))('flags "%s" opening a sentence or a cell', (word) => {
    expect(flagged(`${word}巻き戻せません`)).toBe(true);
    expect(flagged(`| 項目 | ${word}巻き戻せません |`)).toBe(true);
    expect(flagged(`理由です。${word}巻き戻せません`)).toBe(true);
  });

  test.each(['どこにもない', 'どこにも無い', 'どこもない', 'どこも無い'])('flags "%s"', (phrase) => {
    expect(flagged(`この機能は${phrase}`)).toBe(true);
  });

  test.each(['業界初', '業界唯一', '業界最高', '業界最先端', '世界初', '唯一無二', '他に類を見ない'])('flags "%s"', (phrase) => {
    expect(flagged(`これは${phrase}の機能です`)).toBe(true);
  });

  test.each(list('市場,業界'))('flags a superlative scoped by "%s"', (scope) => {
    for (const particle of list('で,において,の中で,では')) {
      expect(flagged(`これは AI Agent ${scope}${particle}最も透明な課金パネルです`)).toBe(true);
    }
  });

  test('flags 業界最 before a size or rank', () => {
    expect(flagged('業界最大級の対応です')).toBe(true);
  });

  test('keeps 最近 and an unscoped 最も', () => {
    expect(flagged('業界では最近、対応が進んでいます')).toBe(false);
    expect(flagged('最も重要な永続化点を覆います')).toBe(false);
  });
});
