import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';

import { LOCALES } from './config';
import { MESSAGES } from './messages';

type MessageTree = { [key: string]: string | MessageTree };

/**
 * Aplana el árbol de mensajes de un idioma a pares `clave.completa → texto`.
 *
 * @param tree - Árbol de mensajes (o un subárbol) tal como sale de los JSON.
 * @param prefix - Ruta de claves acumulada hasta `tree`.
 * @returns Un objeto plano con una entrada por cada mensaje hoja.
 * @throws Nunca lanza.
 * @example
 * ```ts
 * flatten({ common: { ui: { close: 'Cerrar' } } }); // { 'common.ui.close': 'Cerrar' }
 * ```
 */
function flatten(tree: MessageTree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((flat, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string'
      ? { ...flat, [path]: value }
      : { ...flat, ...flatten(value, path) };
  }, {});
}

/**
 * Nombres de los argumentos ICU que usa un mensaje, incluidos los de dentro de plurales,
 * selects y etiquetas de `t.rich`.
 *
 * @param elements - Mensaje ya analizado por el parser de ICU.
 * @returns Los nombres de argumento y de etiqueta, ordenados.
 * @throws Nunca lanza.
 * @example
 * ```ts
 * argumentsOf(parse('Hola {name}')); // ['name']
 * ```
 */
function argumentsOf(elements: MessageFormatElement[]): string[] {
  const names = new Set<string>();
  const visit = (nodes: MessageFormatElement[]) => {
    for (const node of nodes) {
      if (node.type === TYPE.literal || node.type === TYPE.pound) continue;
      names.add(node.value);
      if (node.type === TYPE.plural || node.type === TYPE.select) {
        Object.values(node.options).forEach((option) => visit(option.value));
      }
      if (node.type === TYPE.tag) visit(node.children);
    }
  };
  visit(elements);
  return [...names].sort();
}

const reference = flatten(MESSAGES.es as unknown as MessageTree);

/**
 * Red de seguridad de las traducciones: el español es la referencia y cada idioma debe tener
 * exactamente sus claves, ningún texto vacío y los mismos argumentos ICU. Así una clave que se
 * agrega sólo en un idioma, o un `{count}` que se pierde al traducir, falla aquí y no en pantalla.
 */
describe.each(LOCALES)('mensajes en %s', (locale) => {
  const messages = flatten(MESSAGES[locale] as unknown as MessageTree);

  it('tiene las mismas claves que el español', () => {
    expect(Object.keys(messages).sort()).toEqual(Object.keys(reference).sort());
  });

  it('no deja mensajes vacíos', () => {
    const empty = Object.entries(messages).filter(([, text]) => text.trim() === '');
    expect(empty).toEqual([]);
  });

  it('usa los mismos argumentos ICU que el español y todos se pueden analizar', () => {
    const mismatches = Object.entries(reference).flatMap(([key, text]) => {
      const expected = argumentsOf(parse(text));
      const actual = argumentsOf(parse(messages[key] ?? ''));
      return expected.join() === actual.join() ? [] : [{ key, expected, actual }];
    });
    expect(mismatches).toEqual([]);
  });
});
