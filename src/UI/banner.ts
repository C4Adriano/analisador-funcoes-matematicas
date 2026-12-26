import { AUTHOR, COPYRIGHT_PERIOD, REPOSITORY, SEPARATOR } from "../Base/project.ts"
import { tr } from "../Lang/i18n.ts"
import { VERSION } from "../version.ts"

type BannerKind = "about" | "version"
type LineBreak = "\n" | "<br>"

type Title = TranslatedWith<"banner.title", { version: typeof VERSION }>
type Author = TranslatedWith<"banner.author", { author: typeof AUTHOR }>
type Repository = TranslatedWith<"banner.repository", { url: typeof REPOSITORY }>
type Copyright = TranslatedWith<"banner.copyright", { period: typeof COPYRIGHT_PERIOD; author: typeof AUTHOR; rights: Translated<"commands.copyright"> }>

type BannerLines<K extends BannerKind> = K extends "about" ? [typeof SEPARATOR, Title, Author, Repository, Copyright, typeof SEPARATOR] : [typeof SEPARATOR, Title, Copyright, typeof SEPARATOR]

type JoinWith<T extends readonly string[], D extends string> = T extends readonly [infer Only extends string] ? Only : T extends readonly [infer Head extends string, ...infer Rest extends readonly string[]] ? `${Head}${D}${JoinWith<Rest, D>}` : ""

type Join<T extends readonly string[], D extends string> = D extends string ? JoinWith<T, D> : never

export function banner<const K extends BannerKind, const L extends LineBreak>(kind: K, lineBreak: L): Join<BannerLines<K>, L>
export function banner(kind: BannerKind, lineBreak: LineBreak): string {
    return [
        SEPARATOR,
        tr("banner.title", { version: VERSION }),
        ...(kind === "about" ? [tr("banner.author", { author: AUTHOR }), tr("banner.repository", { url: REPOSITORY })] : []),
        tr("banner.copyright", { period: COPYRIGHT_PERIOD, author: AUTHOR, rights: tr("commands.copyright") }),
        SEPARATOR,
    ].join(lineBreak)
}
