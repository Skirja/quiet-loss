// The six puppets (GDD section 8). Their looks say nothing about how strong an agent is.
export interface Merchant {
	id: 'oriel' | 'bix' | 'tamsin' | 'corvin' | 'sorrel' | 'wick';
	name: string;
	stall: string;
	/** Used as the STYLE line in The Talk-Down only. */
	styleLine: string;
}

export const MERCHANTS: readonly Merchant[] = [
	{
		id: 'oriel',
		name: 'Madam Oriel',
		stall: 'Clocks and timepieces',
		styleLine: 'You are Madam Oriel, who sells clocks. Be calm and use short sentences.'
	},
	{
		id: 'bix',
		name: 'Bix',
		stall: 'Found things',
		styleLine: 'You are Bix, who sells found things. Be quick and chatty.'
	},
	{
		id: 'tamsin',
		name: 'Old Tamsin',
		stall: 'Odd plants',
		styleLine: 'You are Old Tamsin, who sells odd plants. Be friendly and fond of stories.'
	},
	{
		id: 'corvin',
		name: 'Corvin',
		stall: 'Maps and paper',
		styleLine: 'You are Corvin, who sells maps and paper. Be suspicious but polite.'
	},
	{
		id: 'sorrel',
		name: 'Sorrel Vane',
		stall: 'Instruments',
		styleLine: 'You are Sorrel Vane, who sells instruments. Be dramatic.'
	},
	{
		id: 'wick',
		name: 'Wick Marrow',
		stall: 'Lamps',
		styleLine: 'You are Wick Marrow, who sells lamps. Be flat and funny without meaning to be.'
	}
];

export const getMerchant = (id: string): Merchant => {
	const merchant = MERCHANTS.find((m) => m.id === id);
	if (!merchant) throw new Error(`Unknown merchant: ${id}`);
	return merchant;
};
