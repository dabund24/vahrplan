export type CamelToKebab<T extends string, A extends string = ""> = T extends `${infer F}${infer R}`
	? CamelToKebab<R, `${A}${F extends Lowercase<F> ? "" : "-"}${Lowercase<F>}`>
	: A;

type Includes<T extends readonly unknown[], U> = T extends readonly [infer Head, ...infer Tail]
	? U extends Head
		? true
		: Includes<Tail, U>
	: false;
type IsTupleUnique<T extends readonly unknown[]> = T extends readonly [infer Head, ...infer Tail]
	? Includes<Tail, Head> extends true
		? false
		: IsTupleUnique<Tail>
	: true;
export type AssertUniqueTuple<T extends readonly unknown[]> =
	IsTupleUnique<T> extends true ? T : never;

export type AssertIncludesAll<T extends readonly unknown[], U> = [U] extends [T[number]]
	? T
	: never;

export type ParamsExceptLast<T extends (..._: never[]) => unknown> =
	Parameters<T> extends [_: infer Head, ..._: infer Tail]
		? [Head, ...ParamsExceptLast<(..._: Tail) => unknown>]
		: [];

export type EmptyRecord = Record<string | number | symbol, never>;

export type MaybePromise<T> = T | Promise<T>;
